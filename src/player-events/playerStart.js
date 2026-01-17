// File: src/player-events/playerStart.js
// Example event: when a track starts playing

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { formatTrackDuration } = require('../utils/formatDuration');

module.exports = {
    name: 'playerStart', // Event name from discord-player
    async execute(queue, track) {
        // Update setup channel embeds if they exist
        await updateSetupChannelEmbeds(queue, track);
        
        // queue.metadata contains the channel and client if you set it up in play.js
        if (queue.metadata && queue.metadata.channel) {
            // Enhanced embed with better artwork and information
           const embed = new EmbedBuilder()
                .setColor('#2F3136')
                .setDescription(`**-  Now Playing | [\`${track.title}\`](${track.url}) **`)
                .setImage(track.thumbnail)
                .setFooter({ 
                    text: `- ${track.requestedBy.tag}`, 
                    iconURL: track.requestedBy.displayAvatarURL() 
                })

            try {
                 // Create interactive buttons for music control
                const buttons = new ActionRowBuilder()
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

                await queue.metadata.channel.send({ embeds: [embed], components: [buttons] });
            } catch (error) {
                console.error("Error sending 'Now Playing' message:", error);
            }
        }
        console.log(`[Player] Started playing: ${track.title} in guild ${queue.guild.name}`);
    }
};

async function updateSetupChannelEmbeds(queue, track) {
    const client = queue.metadata?.client?.client || queue.metadata?.client;
    if (!client?.setupMessages) return;
    
    const setupData = client.setupMessages.get(queue.guild.id);
    if (!setupData) return;
    
 try {
        const channel = await client.channels.fetch(setupData.channelId);
        if (!channel) return;
        
        // === Update Playlist Embed ===
        const playlistMessage = await channel.messages.fetch(setupData.playlistMessageId);
        
        const tracks = queue.tracks.toArray();
        const upNextString = tracks.length > 0
            ? tracks.slice(0, 10).map((t, i) => 
                `${i + 1}. **[${t.title}](${t.url})** - \`${t.duration}\``
              ).join('\n')
            : 'لا يوجد أغاني تالية في القائمة.';
        
        const playlistEmbed = new EmbedBuilder()
            .setColor("#2F3136")
            .setAuthor({
                name: `قائمة التشغيل - [ ${queue.tracks.size + 1} أغنية ]`,
                iconURL: queue.guild.iconURL({ dynamic: true }),
            })
            .setDescription(upNextString)
            .addFields([
                {
                    name: `الاغنية الحالية`,
                    value: `**[${track.title}](${track.url})** - \`${
                        track.live
                          ? `🔴 بث مباشر`
                          : formatTrackDuration(track.duration) || 'N/A'
                      }\` - ${track.requestedBy}`,
                },
            ])
            .setFooter({
                text: queue.guild.name,
                iconURL: queue.guild.iconURL({ dynamic: true }),
            })
            .setTimestamp();
            
        await playlistMessage.edit({ embeds: [playlistEmbed] });
        
        // Update now playing embed with unlocked buttons
        const nowPlayingMessage = await channel.messages.fetch(setupData.nowPlayingMessageId);
        
        // Enhanced thumbnail handling - prioritize track artwork over default image
        let thumbnailUrl = null;

        // Priority 1: Preserved original artwork (from Spotify, etc.)
        if (track.originalArtwork) {
            thumbnailUrl = track.originalArtwork;
        }
        // Priority 2: Non-YouTube thumbnails (higher quality)
        else if (track.thumbnail && track.thumbnail.includes('http') && !track.thumbnail.includes('i.ytimg.com')) {
            thumbnailUrl = track.thumbnail;
        }
        // Priority 3: Raw thumbnails that aren't YouTube
        else if (track.raw && track.raw.thumbnail && !track.raw.thumbnail.includes('i.ytimg.com')) {
            thumbnailUrl = track.raw.thumbnail;
        }
        // Priority 4: Raw image data
        else if (track.raw && track.raw.image && !track.raw.image.includes('i.ytimg.com')) {
            thumbnailUrl = track.raw.image;
        }
        // Priority 5: Metadata thumbnails
        else if (track.metadata && track.metadata.thumbnail && !track.metadata.thumbnail.includes('i.ytimg.com')) {
            thumbnailUrl = track.metadata.thumbnail;
        }
        // Priority 6: Any thumbnail as fallback (including YouTube)
        else if (track.thumbnail && track.thumbnail.includes('http')) {
            thumbnailUrl = track.thumbnail;
        }
        // Priority 7: Raw thumbnails as final fallback
        else if (track.raw?.thumbnail) {
            thumbnailUrl = track.raw.thumbnail;
        }
        // Only use default image if no track thumbnail is available at all
        else {
            thumbnailUrl = 'https://cdn.discordapp.com/attachments/1263949629611970694/1413877480112263298/hq720.jpg?ex=68bd8783&is=68bc3603&hm=daeda6a063927e787b7cd953cbf19642c5e0911c2081b64ba318c95caec63707&';
        }
        
        const nowPlayingEmbed = new EmbedBuilder()
            .setColor('#2F3136')
            .setTitle(track.title)
            .setURL(track.url)
            .setImage(thumbnailUrl)
            .addFields(
                { name: `** الوقت **`, value: formatTrackDuration(track.duration) || 'N/A', inline: true },
                { name: '** عن طريق **', value: `${track.requestedBy || 'Unknown'}`, inline: true }
            )
        
        // Create active control buttons
        const activeButtons = new ActionRowBuilder()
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
        
        await nowPlayingMessage.edit({ 
            embeds: [nowPlayingEmbed], 
            components: [activeButtons] 
        });
        
    } catch (error) {
        console.error('Error updating setup channel embeds:', error);
    }
}