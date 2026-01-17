// File: src/player-events/audioTrackAdd.js
// Example event: when a track is added to the queue

const { EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'audioTrackAdd', // Event name from discord-player
    async execute(queue, track) {
        if (queue.metadata && queue.metadata.channel && queue.isPlaying()) { // Only send if already playing
            const embed = new EmbedBuilder()
                .setColor('#2F3136')
                    .setDescription(`☑ | Added **[${track.title}](${track.url})** to the queue.`)
                    // .setAuthor() تم حذف هذا السطر لتجنب ظهور صورة ثانية
                    .setFooter({ 
                        text: `- ${track.requestedBy.tag}`, // هذا السطر سيعرض الصورة والمعلومات
                        iconURL: track.requestedBy.displayAvatarURL() 
                    })
             try {
                // Avoid sending this if the "play" command itself is handling the feedback for the first track
                if (queue.tracks.size > 1 || (queue.currentTrack && queue.currentTrack.id !== track.id)) {
                     await queue.metadata.channel.send({ embeds: [embed] });
                }
            } catch (error) {
                console.error("Error sending 'Track Added' message:", error);
            }
        }
        console.log(`[Player] Track added: ${track.title} to queue in guild ${queue.guild.name}`);
    }
};