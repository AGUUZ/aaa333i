// File: src/commands/music/resume.js

const { SlashCommandBuilder } = require('@discordjs/builders');
const { EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resume')
        .setDescription('Resume the currently paused track'),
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

        await interaction.deferReply();
        
        try {
            // Check if the player exists
            const queue = client.player.nodes.get(interaction.guildId);
            
            if (!queue) {
                return interaction.editReply('❌ | Nothing is in the queue!');
            }
            
            if (!queue.node.isPaused()) {
                return interaction.editReply('❌ | The music is already playing!');
            }
            
            // Resume the player
            queue.node.resume();
            
            // Create an embed to display the resume action
            const embed = new EmbedBuilder()
                .setColor(0x2ECC71) // Green for resume
                .setTitle('▶️ Resumed')
                .setDescription(`Resumed playing **${queue.currentTrack.title}**`)
                .setThumbnail(queue.currentTrack.thumbnail)
                .setFooter({ 
                    text: `Requested by ${interaction.user.tag}`, 
                    iconURL: interaction.user.displayAvatarURL() 
                });
            
            await interaction.editReply({ embeds: [embed] });
            
        } catch (error) {
            console.error('Error in resume command:', error);
            await interaction.editReply(`❌ | Error: ${error.message}`);
        }
    },
};
