// File: src/events/interactionCreate.js
const { Events, PermissionsBitField } = require('discord.js');

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction, client) {
        // Handle slash commands
        if (interaction.isChatInputCommand()) {
            const command = client.commands.get(interaction.commandName);

            if (!command) {
                console.error(`No command matching ${interaction.commandName} was found.`);
                try {
                    await interaction.reply({ content: `Error: Command "${interaction.commandName}" not found.`, ephemeral: true });
                } catch (e) {
                    console.error("Error replying to unknown command interaction:", e);
                }
                return;
            }

            try {
                await command.execute(interaction, client);
            } catch (error) {
                console.error(`Error executing ${interaction.commandName}:`, error);
                if (interaction.replied || interaction.deferred) {
                    try {
                        await interaction.followUp({ content: 'There was an error while executing this command!', ephemeral: true });
                    } catch (e) {
                        console.error("Error sending followUp after command execution error:", e);
                    }
                } else {
                    try {
                        await interaction.reply({ content: 'There was an error while executing this command!', ephemeral: true });
                    } catch (e) {
                        console.error("Error sending reply after command execution error:", e);
                    }
                }
            }
        }
        
        // Handle button interactions
        if (interaction.isButton()) {
            const queue = client.player.nodes.get(interaction.guildId);

            const isSetupChannel = client.setupMessages && client.setupMessages.has(interaction.guildId) && 
                                 client.setupMessages.get(interaction.guildId).channelId === interaction.channelId;

            if (interaction.component && interaction.component.disabled) {
                return interaction.reply({ content: '❌ | No music is currently playing! Start playing music to use controls.', ephemeral: true });
            }

            if (!queue || (!queue.currentTrack && interaction.customId !== 'music_pause_resume')) {
                return interaction.reply({ content: '❌ | No music is currently loaded!', ephemeral: true });
            }

            // ✅ تحقق من DJ Role أو Administrator
            const djRoleId = process.env.DJ_ROLE_ID;
            const member = interaction.member;

            if (
                !member.permissions.has(PermissionsBitField.Flags.Administrator) &&
                (!djRoleId || !member.roles.cache.has(djRoleId))
            ) {
                return interaction.reply({
                    content: '❌ | You need the DJ role or Administrator permission to use these controls!',
                    ephemeral: true,
                });
            }

            try {
                switch (interaction.customId) {
                    case 'music_skip':
                        if (queue.tracks.size === 0) {
                            queue.node.stop();
                            await interaction.reply({ content: '⏭️ | Skipped! No more tracks in queue.', ephemeral: isSetupChannel });
                        } else {
                            queue.node.skip();
                            await interaction.reply({ content: '⏭️ | Skipped to the next track!', ephemeral: isSetupChannel });
                        }
                        break;

                    case 'music_pause_resume':
                        if (queue.node.isPaused()) {
                            queue.node.resume();
                            await interaction.reply({ content: '▶️ | Music resumed!', ephemeral: isSetupChannel });
                        } else {
                            queue.node.pause();
                            await interaction.reply({ content: '⏸️ | Music paused!', ephemeral: isSetupChannel });
                        }
                        break;

                    case 'music_repeat':
                        const currentMode = queue.repeatMode;
                        let newMode, modeText;
                        
                        if (currentMode === 0) { 
                            newMode = 1;
                            modeText = 'Track';
                        } else if (currentMode === 1) { 
                            newMode = 2;
                            modeText = 'Queue';
                        } else { 
                            newMode = 0;
                            modeText = 'Off';
                        }
                        
                        queue.setRepeatMode(newMode);
                        await interaction.reply({ content: `🔁 | Repeat mode set to: **${modeText}**`, ephemeral: isSetupChannel });
                        break;

                    case 'music_stop':
                        queue.node.stop();
                        queue.tracks.clear();
                        
                        const is247Active = client.mode247 && client.mode247.has(interaction.guildId);
                        if (is247Active) {
                            await interaction.reply({ content: '⏹️ | Music stopped! Bot remains in voice channel (24/7 mode active).', ephemeral: isSetupChannel });
                        } else {
                            await interaction.reply({ content: '⏹️ | Music stopped! Bot remains in voice channel ready for new music.', ephemeral: isSetupChannel });
                        }
                        break;

                    default:
                        await interaction.reply({ content: '❌ | Unknown button interaction!', ephemeral: true });
                }
            } catch (error) {
                console.error('Error handling button interaction:', error);
                try {
                    await interaction.reply({ content: '❌ | An error occurred while processing your request!', ephemeral: true });
                } catch (replyError) {
                    console.error('Error replying to button interaction:', replyError);
                }
            }
        }
    },
};
