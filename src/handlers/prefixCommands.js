// File: src/handlers/prefixCommands.js
// Handles prefix command execution

const { Collection } = require("discord.js");

class PrefixCommandHandler {
    constructor(client, prefixStorage) {
        this.client = client;
        this.prefixStorage = prefixStorage;
        this.commands = new Collection();
        this.aliases = new Collection();
    }

    // Register a prefix command based on a slash command
    registerCommand(slashCommand) {
        const name = slashCommand.data.name;

        // Create prefix command wrapper
        const prefixCommand = {
            name: name,
            description: slashCommand.data.description,
            aliases: name === 'play' ? ['p'] : [], // Add 'p' alias for play command
            execute: async (message, args, client) => {
                try {
                    // Create a fake interaction object for compatibility
                    const fakeInteraction = this.createFakeInteraction(
                        message,
                        slashCommand.data,
                        args,
                    );

                    // Execute the original slash command
                    await slashCommand.execute(fakeInteraction, client);
                } catch (error) {
                    console.error(
                        `[PrefixCommands] Error executing ${name}:`,
                        error.message,
                    );

                    // Send error message
                    try {
                        await message.reply({
                            content:
                                "❌ | An error occurred while executing this command.",
                            allowedMentions: { repliedUser: false },
                        });
                    } catch (replyError) {
                        console.error(
                            "[PrefixCommands] Failed to send error message:",
                            replyError.message,
                        );
                    }
                }
            },
        };

        this.commands.set(name, prefixCommand);

        // Register aliases if any
        if (prefixCommand.aliases && prefixCommand.aliases.length > 0) {
            prefixCommand.aliases.forEach((alias) => {
                this.aliases.set(alias, name);
            });
        }
    }

    // Create a fake interaction object to maintain compatibility with slash commands
    createFakeInteraction(message, commandData, args) {
        const fakeInteraction = {
            // Basic properties
            id: message.id,
            type: 2, // APPLICATION_COMMAND
            commandName: commandData.name,
            user: message.author,
            member: message.member,
            guild: message.guild,
            guildId: message.guildId,
            channel: message.channel,
            channelId: message.channelId,
            createdTimestamp: message.createdTimestamp,

            // Reply system
            replied: false,
            deferred: false,
            ephemeral: false,

            // Reply methods
            reply: async (options) => {
                if (typeof options === "string") {
                    options = { content: options };
                }

                fakeInteraction.replied = true;

                return await message.reply({
                    ...options,
                    allowedMentions: { repliedUser: false },
                });
            },

            editReply: async (options) => {
                if (typeof options === "string") {
                    options = { content: options };
                }

                if (fakeInteraction.lastReply) {
                    return await fakeInteraction.lastReply.edit(options);
                } else {
                    // If no previous reply, create a new one
                    fakeInteraction.lastReply = await message.reply({
                        ...options,
                        allowedMentions: { repliedUser: false },
                    });
                    return fakeInteraction.lastReply;
                }
            },

            deferReply: async (options = {}) => {
                fakeInteraction.deferred = true;
                fakeInteraction.ephemeral = options.ephemeral || false;

                // Send typing indicator
                await message.channel.sendTyping();

                return Promise.resolve();
            },

            followUp: async (options) => {
                if (typeof options === "string") {
                    options = { content: options };
                }

                return await message.channel.send(options);
            },

            // Options system - parse arguments based on command structure
            options: this.createFakeOptions(commandData, args, message),
        };

        return fakeInteraction;
    }

    // Create fake options object to handle command arguments
    createFakeOptions(commandData, args, message) {
        const options = {};
        const optionGetters = {};

        // Parse options from command data if available
        if (commandData.options && commandData.options.length > 0) {
            let argIndex = 0;

            for (const option of commandData.options) {
                const value = args[argIndex];

                if (option.required && !value) {
                    // For required options, use empty string if not provided
                    options[option.name] = "";
                } else if (value !== undefined) {
                    // Parse value based on option type
                    switch (option.type) {
                        case 4: // INTEGER
                            options[option.name] = parseInt(value) || 0;
                            break;
                        case 10: // NUMBER
                            options[option.name] = parseFloat(value) || 0;
                            break;
                        case 5: // BOOLEAN
                            options[option.name] = [
                                "true",
                                "1",
                                "yes",
                                "on",
                            ].includes(value.toLowerCase());
                            break;
                        case 7: // CHANNEL
                            // Parse channel mention or ID
                            if (value) {
                                const channelId = value.replace(/[<#>]/g, '');
                                const channel = message.guild.channels.cache.get(channelId);
                                options[option.name] = channel || null;
                            } else {
                                options[option.name] = null;
                            }
                            break;
                        default: // STRING and others
                            // Special handling for 'query' parameter to support full song titles
                            if (option.name === 'query') {
                                options[option.name] = args.join(" ");
                            } else {
                                options[option.name] = value;
                            }
                            break;
                    }
                    argIndex++;
                } else {
                    options[option.name] = null;
                }
            }
        } else {
            // If no specific options defined, treat all args as 'query' (common for music commands)
            if (args.length > 0) {
                options.query = args.join(" ");
            }
        }

        // Create getter methods for options
        optionGetters.getString = (name) => options[name] || null;
        optionGetters.getInteger = (name) => parseInt(options[name]) || null;
        optionGetters.getNumber = (name) => parseFloat(options[name]) || null;
        optionGetters.getBoolean = (name) => Boolean(options[name]);
        optionGetters.getUser = (name) => {
            const value = options[name];
            if (!value) return null;

            // Try to parse user mention
            const userMatch = value.match(/^<@!?(\d+)>$/);
            if (userMatch) {
                return (
                    message.guild.members.cache.get(userMatch[1])?.user || null
                );
            }

            // Try to find user by username/display name
            return (
                message.guild.members.cache.find(
                    (member) =>
                        member.user.username
                            .toLowerCase()
                            .includes(value.toLowerCase()) ||
                        member.displayName
                            .toLowerCase()
                            .includes(value.toLowerCase()),
                )?.user || null
            );
        };
        optionGetters.getMember = (name) => {
            const user = optionGetters.getUser(name);
            return user ? message.guild.members.cache.get(user.id) : null;
        };
        optionGetters.getChannel = (name) => {
            const value = options[name];
            if (!value) return null;

            // If it's already a channel object, return it
            if (value.type !== undefined && value.guild !== undefined) {
                return value;
            }

            // If it's a string, try to parse channel mention
            if (typeof value === 'string') {
                const channelMatch = value.match(/^<#(\d+)>$/);
                if (channelMatch) {
                    return (
                        message.guild.channels.cache.get(channelMatch[1]) || null
                    );
                }

                // Try to find channel by name
                return (
                    message.guild.channels.cache.find((channel) =>
                        channel.name.toLowerCase().includes(value.toLowerCase()),
                    ) || null
                );
            }

            return null;
        };
        optionGetters.getRole = (name) => {
            const value = options[name];
            if (!value) return null;

            // Try to parse role mention
            const roleMatch = value.match(/^<@&(\d+)>$/);
            if (roleMatch) {
                return message.guild.roles.cache.get(roleMatch[1]) || null;
            }

            // Try to find role by name
            return (
                message.guild.roles.cache.find((role) =>
                    role.name.toLowerCase().includes(value.toLowerCase()),
                ) || null
            );
        };

        return optionGetters;
    }

    // Execute a prefix command
    async executeCommand(message, commandName, args) {
        // Check if command exists
        let command = this.commands.get(commandName);

        // Check aliases if command not found directly
        if (!command) {
            const aliasName = this.aliases.get(commandName);
            if (aliasName) {
                command = this.commands.get(aliasName);
            }
        }

        if (!command) {
            return; // Command not found, ignore silently
        }

        try {
            await command.execute(message, args, this.client);
        } catch (error) {
            console.error(
                `[PrefixCommands] Error executing ${commandName}:`,
                error.message,
            );

            try {
                await message.reply({
                    content:
                        "❌ | There was an error while executing this command!",
                    allowedMentions: { repliedUser: false },
                });
            } catch (replyError) {
                console.error(
                    "[PrefixCommands] Failed to send error message:",
                    replyError.message,
                );
            }
        }
    }

    // Get all registered commands
    getCommands() {
        return this.commands;
    }

    // Get command by name
    getCommand(name) {
        return (
            this.commands.get(name) || this.commands.get(this.aliases.get(name))
        );
    }
}

module.exports = PrefixCommandHandler;
