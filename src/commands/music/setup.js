// File: src/commands/music/setup.js
// Setup command to send music control embeds to a mentioned channel

const { SlashCommandBuilder } = require('@discordjs/builders');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Sets up music control embeds in the mentioned channel.')
        .addChannelOption(option =>
            option.setName('channel')
                .setDescription('The channel to set up music controls in')
                .setRequired(true)
                .addChannelTypes(ChannelType.GuildText)),
    async execute(interaction, client) {
        // Handle both slash commands and prefix commands
        const isSlashCommand = interaction.isChatInputCommand && interaction.isChatInputCommand();
        
        if (isSlashCommand) {
            await interaction.deferReply();
        }

        try {
            // Get the channel - different logic for slash vs prefix commands
            let channel;
            
            if (isSlashCommand) {
                // For slash commands
                channel = interaction.options.getChannel('channel');
                
                // Check permissions for slash commands
                if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
                    return interaction.editReply({ 
                        content: '❌ | You need "Manage Channels" permission to use this command!', 
                        ephemeral: true 
                    });
                }
            } else {
                // For prefix commands - get channel from options (now properly parsed)
                channel = interaction.options?.getChannel ? interaction.options.getChannel('channel') : null;
                
                if (!channel) {
                    return interaction.reply('❌ | Please mention a channel! Example: `!setup #music-control`');
                }
                
                // Check permissions for prefix commands
                if (!interaction.member.permissions.has(PermissionFlagsBits.ManageChannels)) {
                    return interaction.reply('❌ | You need "Manage Channels" permission to use this command!');
                }
            }

            // Verify it's a text channel
            if (channel.type !== ChannelType.GuildText) {
                const errorMsg = '❌ | Please select a text channel!';
                return isSlashCommand ? interaction.editReply({ content: errorMsg, ephemeral: true }) : interaction.reply(errorMsg);
            }

            // Check if bot has permissions in the target channel
            const botPermissions = channel.permissionsFor(client.user);
            if (!botPermissions.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
                const errorMsg = '❌ | I don\'t have permission to send messages or embeds in that channel!';
                return isSlashCommand ? interaction.editReply({ content: errorMsg, ephemeral: true }) : interaction.reply(errorMsg);
            }

            // Store the setup channel ID for this guild
            if (!client.setupChannels) {
                client.setupChannels = new Map();
            }
            client.setupChannels.set(interaction.guild.id, channel.id);

            // Create playlist embed (empty)
            const playlistEmbed = new EmbedBuilder()
                .setColor('#2F3136')
                .setTitle(`> قائمه  التشغيل`);

            // ===================================
            // ===== START: CODE CORRECTION ======
            // ===================================

            // Create now playing embed with default image and locked buttons
            const nowPlayingEmbed = new EmbedBuilder()
                .setColor('#2F3136') // Gray color for inactive state
                .setAuthor({
                    name: `انضم إلى قناة صوتية واكتب اسم الأغنية أو أرسل رابط الأغنية فقط`,
                })
                .setImage('https://cdn.discordapp.com/attachments/1263949629611970694/1413877480112263298/hq720.jpg?ex=68bd8783&is=68bc3603&hm=daeda6a063927e787b7cd953cbf19642c5e0911c2081b64ba318c95caec63707&')
                .setFooter({
                    text: interaction.guild.name, // Corrected from: guild.name
                    iconURL: interaction.guild.iconURL(), // Corrected from: guild.iconURL()
                });

            // ===================================
            // ====== END: CODE CORRECTION =======
            // ===================================

            // Create locked control buttons
            const lockedButtons = new ActionRowBuilder()
                 .addComponents(
                        
                        new ButtonBuilder()
                            .setCustomId('music_pause_resume')
                            .setLabel('P/R')
                            .setEmoji('<:a_ali_19:1413953612358357174>')
                            .setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder()
                            .setCustomId('music_stop')
                            .setLabel('Stop')
                            .setEmoji('<:a_ali_24:1413953643559780453>')
                            .setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder()
                            .setCustomId('music_skip')
                            .setLabel('Skip')
                            .setEmoji('<:a_ali_22:1413949871752351744>')
                            .setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder()
                            .setCustomId('music_repeat')
                            .setLabel('Loop')
                            .setEmoji('<:a_ali_16:1413953896883421366>')
                            .setStyle(ButtonStyle.Secondary)
                    );

            // Send the embeds to the mentioned channel
            const playlistMessage = await channel.send({ embeds: [playlistEmbed] });
            const nowPlayingMessage = await channel.send({ 
                embeds: [nowPlayingEmbed], 
                components: [lockedButtons] 
            });

            // Store message IDs for later updates
            if (!client.setupMessages) {
                client.setupMessages = new Map();
            }
            client.setupMessages.set(interaction.guild.id, {
                playlistMessageId: playlistMessage.id,
                nowPlayingMessageId: nowPlayingMessage.id,
                channelId: channel.id
            });

            const successMsg = `✅ | Music control embeds set up successfully in ${channel}!\n\n📝 **How to use:**\n• Simply send a song name, YouTube link, or playlist link in any channel to play music\n• The music controls will automatically update in ${channel}`;
            
            if (isSlashCommand) {
                await interaction.editReply({ content: successMsg });
            } else {
                await interaction.reply(successMsg);
            }

        } catch (error) {
            console.error('Error in setup command:', error);
            const errorMsg = '❌ | An error occurred while setting up the music controls. Make sure I have permission to send messages and embeds in the target channel.';
            
            if (isSlashCommand) {
                await interaction.editReply({ content: errorMsg, ephemeral: true });
            } else {
                await interaction.reply(errorMsg);
            }
        }
    },
};