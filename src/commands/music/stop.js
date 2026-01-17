// File: src/commands/music/stop.js

const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stop')
        .setDescription('Stops the music and clears the queue.'),
    async execute(interaction, client) {
        // 🔒 Check DJ role or Administrator
        const djRoleId = process.env.DJ_ROLE_ID;
        const member = interaction.member;

        if (
            !member.permissions.has(PermissionsBitField.Flags.Administrator) &&
            (!djRoleId || !member.roles.cache.has(djRoleId))
        ) {
            return interaction.reply({
                content: '❌ | You need the DJ role or Administrator permission to use this command!',
                ephemeral: true,
            });
        }

        const queue = client.player.nodes.get(interaction.guildId);

        if (!queue || !queue.isPlaying()) {
            return interaction.reply({ content: '❌ | No music is currently playing!', ephemeral: true });
        }
        
        if (interaction.member.voice.channelId !== queue.connection.joinConfig.channelId) {
            return interaction.reply({ content: '❌ | You need to be in the same voice channel as the bot to stop the music!', ephemeral: true });
        }

        // Stop the player and clear the queue but don't leave the channel
        queue.node.stop();
        queue.tracks.clear();

        // Check if 24/7 mode is active
        const is247Active = client.mode247 && client.mode247.has(interaction.guildId);

        if (is247Active) {
            return interaction.reply({ content: '✅ | Music stopped and queue cleared. Bot remains in voice channel (24/7 mode active).' });
        } else {
            return interaction.reply({ content: '✅ | Music stopped and queue cleared. Bot remains in voice channel ready for new music.' });
        }
    },
};
