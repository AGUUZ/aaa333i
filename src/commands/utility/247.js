// File: src/commands/utility/247.js
// Command to keep the bot connected to a voice channel 24/7

const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('247')
        .setDescription('Toggle 24/7 mode - keeps the bot connected to the voice channel.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    async execute(interaction, client) {
        const member = interaction.member;
        
        if (!member.voice.channel) {
            return interaction.reply({ 
                content: '❌ | You need to be in a voice channel to use 24/7 mode!', 
                ephemeral: true 
            });
        }

        const guildId = interaction.guildId;
        const voiceChannelId = member.voice.channelId;

        // Initialize 247 storage if not exists
        if (!client.mode247) {
            client.mode247 = new Map();
        }

        const is247Active = client.mode247.has(guildId);

        if (is247Active) {
            // Disable 247 mode
            client.mode247.delete(guildId);
            return interaction.reply({ 
                content: '✅ | 24/7 mode disabled. The bot will leave the channel when music stops.' 
            });
        } else {
            // Enable 247 mode
            client.mode247.set(guildId, {
                channelId: voiceChannelId,
                channelName: member.voice.channel.name,
                enabledBy: interaction.user.id,
                enabledAt: Date.now()
            });

            // Try to connect to the voice channel if not already connected
            let queue = client.player.nodes.get(guildId);
            
            if (!queue || !queue.connection) {
                try {
                    // Create a queue if it doesn't exist
                    queue = client.player.nodes.create(interaction.guild, {
                        metadata: {
                            channel: interaction.channel,
                            client: interaction.guild.members.me,
                            requestedBy: interaction.user,
                        },
                        selfDeaf: true,
                        volume: 80,
                        leaveOnEmpty: false,  // Don't leave when channel is empty in 247 mode
                        leaveOnEmptyCooldown: 0,
                        leaveOnEnd: false,    // Don't leave when queue ends in 247 mode
                        leaveOnEndCooldown: 0,
                        bufferingTimeout: 2000,
                        connectionTimeout: 15000,
                        disableVolume: false,
                        maxSize: 500,
                        maxHistorySize: 10,
                        noEmitAddTrackOnRepeat: true,
                        pauseOnEmpty: false,
                        ytdlOptions: {
                            highWaterMark: 1 << 23,
                            quality: 'highestaudio'
                        }
                    });

                    await queue.connect(member.voice.channel);
                } catch (error) {
                    console.error('Error connecting to voice channel for 247 mode:', error);
                    client.mode247.delete(guildId);
                    return interaction.reply({ 
                        content: '❌ | Could not connect to your voice channel for 24/7 mode!', 
                        ephemeral: true 
                    });
                }
            }

            return interaction.reply({ 
                content: `✅ | 24/7 mode enabled for **${member.voice.channel.name}**!\n` +
                        `The bot will stay connected to this channel and reconnect if disconnected.\n` +
                        `Use \`/247\` again to disable.` 
            });
        }
    },
};