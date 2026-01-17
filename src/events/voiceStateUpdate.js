// File: src/events/voiceStateUpdate.js
// Handle voice state updates for 24/7 mode reconnection

const { Events } = require('discord.js');

module.exports = {
    name: Events.VoiceStateUpdate,
    async execute(oldState, newState, client) {
        // Check if it's the bot that left the voice channel
        if (oldState.member.id === client.user.id && oldState.channelId && !newState.channelId) {
            const guildId = oldState.guild.id;
            
            // Check if 247 mode is active for this guild
            if (client.mode247 && client.mode247.has(guildId)) {
                const mode247Data = client.mode247.get(guildId);
                const targetChannel = oldState.guild.channels.cache.get(mode247Data.channelId);
                
                if (targetChannel) {
                    console.log(`[247 Mode] Bot disconnected from voice channel. Attempting to reconnect to ${targetChannel.name}`);
                    
                    try {
                        // Wait a moment before reconnecting to avoid immediate reconnection loops
                        setTimeout(async () => {
                            try {
                                // Try to get existing queue or create new one
                                let queue = client.player.nodes.get(guildId);
                                
                                if (!queue) {
                                    // Create a new queue with 247 settings
                                    queue = client.player.nodes.create(oldState.guild, {
                                        metadata: {
                                            channel: targetChannel, // Use the target channel as metadata
                                            client: oldState.guild.members.me,
                                            requestedBy: null,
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
                                }
                                
                                // Connect to the target channel
                                await queue.connect(targetChannel);
                                console.log(`[247 Mode] Successfully reconnected to ${targetChannel.name}`);
                                
                            } catch (reconnectError) {
                                console.error(`[247 Mode] Failed to reconnect to voice channel:`, reconnectError);
                                
                                // Optional: Try again after a longer delay
                                setTimeout(async () => {
                                    try {
                                        let queue = client.player.nodes.get(guildId);
                                        if (!queue) {
                                            queue = client.player.nodes.create(oldState.guild, {
                                                metadata: {
                                                    channel: targetChannel,
                                                    client: oldState.guild.members.me,
                                                    requestedBy: null,
                                                },
                                                selfDeaf: true,
                                                volume: 80,
                                                leaveOnEmpty: false,
                                                leaveOnEmptyCooldown: 0,
                                                leaveOnEnd: false,
                                                leaveOnEndCooldown: 0
                                            });
                                        }
                                        
                                        await queue.connect(targetChannel);
                                        console.log(`[247 Mode] Successfully reconnected on second attempt to ${targetChannel.name}`);
                                    } catch (secondAttemptError) {
                                        console.error(`[247 Mode] Second reconnection attempt failed:`, secondAttemptError);
                                    }
                                }, 10000); // Wait 10 seconds before second attempt
                            }
                        }, 3000); // Wait 3 seconds before first reconnection attempt
                        
                    } catch (error) {
                        console.error(`[247 Mode] Error in reconnection process:`, error);
                    }
                } else {
                    console.warn(`[247 Mode] Target voice channel not found, disabling 247 mode for guild ${guildId}`);
                    client.mode247.delete(guildId);
                }
            }
        }
    },
};