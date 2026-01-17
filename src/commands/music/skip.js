// File: src/commands/music/skip.js

const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('skip')
        .setDescription('Skips the current song.'),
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
            return interaction.reply({ content: '❌ | You need to be in the same voice channel as the bot to skip!', ephemeral: true });
        }

        const currentTrack = queue.currentTrack;
        const success = queue.node.skip();

        return interaction.reply({
            content: success ? `✅ | Skipped **${currentTrack?.title || 'the current song'}**!` : '❌ | Something went wrong while trying to skip!',
            ephemeral: !success // Make it ephemeral if skipping failed
        });
    },
};
