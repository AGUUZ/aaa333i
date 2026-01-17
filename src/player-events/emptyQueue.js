// File: src/player-events/emptyQueue.js
// Example event: when the queue becomes empty

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    name: 'emptyQueue',
    async execute(queue) {
        // Reset setup channel embeds to default state
        await resetSetupChannelEmbeds(queue);
        
        if (queue.metadata && queue.metadata.channel) {
             try {
                // You can uncomment the line below if you want a message when the queue ends
                // await queue.metadata.channel.send('✅ | Queue finished! No more songs to play.');
            } catch (error) {
                console.error("Error sending 'Empty Queue' message:", error);
            }
        }
        console.log(`[Player] Queue is empty in guild ${queue.guild.name}.`);
    }
};

async function resetSetupChannelEmbeds(queue) {
    const client = queue.metadata?.client?.client || queue.metadata?.client;
    if (!client?.setupMessages) return;
    
    const setupData = client.setupMessages.get(queue.guild.id);
    if (!setupData) return;
    
    try {
        const channel = await client.channels.fetch(setupData.channelId);
        if (!channel) return;
        
        // Reset playlist embed to empty state
        const playlistMessage = await channel.messages.fetch(setupData.playlistMessageId);
        const playlistEmbed = new EmbedBuilder()
            .setColor('#2F3136')
            .setTitle(`> قائمه  التشغيل`);
        await playlistMessage.edit({ embeds: [playlistEmbed], components: [] }); // Also remove components if any
        
        // Reset now playing embed to default state with locked buttons
        const nowPlayingMessage = await channel.messages.fetch(setupData.nowPlayingMessageId);

        // ===================================
        // ===== START: CODE CORRECTION ======
        // ===================================

        const nowPlayingEmbed = new EmbedBuilder()
             .setColor('#2F3136') // Gray color for inactive state
                .setAuthor({
                    name: `انضم إلى قناة صوتية واكتب اسم الأغنية أو أرسل رابط الأغنية فقط`,
                })
                .setImage('https://cdn.discordapp.com/attachments/1263949629611970694/1413877480112263298/hq720.jpg?ex=68bd8783&is=68bc3603&hm=daeda6a063927e787b7cd953cbf19642c5e0911c2081b64ba318c95caec63707&')
                .setFooter({
                    text: queue.guild.name,      // Corrected from: interaction.guild.name
                    iconURL: queue.guild.iconURL(), // Corrected from: interaction.guild.iconURL()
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
        
        await nowPlayingMessage.edit({ 
            embeds: [nowPlayingEmbed], 
            components: [lockedButtons] 
        });
        
    } catch (error) {
        console.error('Error resetting setup channel embeds:', error);
    }
}