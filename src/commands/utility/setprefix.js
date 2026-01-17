// File: src/commands/utility/setprefix.js
// Command to change the bot prefix

const { SlashCommandBuilder } = require('@discordjs/builders');
const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setprefix')
        .setDescription('Changes the bot prefix for this server.')
        .addStringOption(option =>
            option.setName('prefix')
                .setDescription('New prefix (max 5 characters, no spaces)')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    async execute(interaction, client) {
        const newPrefix = interaction.options.getString('prefix');
        
        // Validate prefix
        if (newPrefix.length > 5) {
            return interaction.reply({ 
                content: '❌ | Prefix cannot be longer than 5 characters!', 
                ephemeral: true 
            });
        }
        
        if (newPrefix.includes(' ') || newPrefix.includes('\n') || newPrefix.includes('\t')) {
            return interaction.reply({ 
                content: '❌ | Prefix cannot contain spaces or line breaks!', 
                ephemeral: true 
            });
        }
        
        // Set the new prefix
        const success = client.prefixStorage.setPrefix(interaction.guildId, newPrefix);
        
        if (success) {
            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle('✅ Prefix Updated')
                .setDescription(`Bot prefix has been changed to: \`${newPrefix}\``)
                .addFields([
                    { name: 'Example Usage', value: `\`${newPrefix}play Never Gonna Give You Up\``, inline: false },
                    { name: 'Reset to Default', value: `Use \`/setprefix !\` to reset to default prefix`, inline: false }
                ])
                .setFooter({ text: `Changed by ${interaction.user.tag}` })
                .setTimestamp();
            
            await interaction.reply({ embeds: [embed] });
        } else {
            await interaction.reply({ 
                content: '❌ | Failed to update prefix. Please try again.', 
                ephemeral: true 
            });
        }
    },
};