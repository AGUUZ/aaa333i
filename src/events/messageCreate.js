// File: src/events/messageCreate.js
// Handles message-based prefix commands and auto-play

const { QueryType } = require('discord-player');

module.exports = {
    name: 'messageCreate',
    async execute(message, client) {
        // Ignore messages from bots (except for bot messages in setup channels that need to be deleted)
        if (message.author.bot && !isSetupChannel(message, client)) return;
        
        // Ignore messages not in guilds
        if (!message.guild) return;
        
        // Check if this is a setup channel and handle message deletion
        if (isSetupChannel(message, client)) {
            await handleSetupChannelMessage(message, client);
            return;
        }
        
        // Get the prefix for this guild
        const prefix = client.prefixStorage.getPrefix(message.guildId);

        // ✅ اختصارات الأوامر (aliases)
        const aliases = {
            p: "play",
            ش: "play",
            شغل: "play",
            v: "volume",
            صوت: "volume",
            vol: "volume",
            s: "skip",
            تخطي: "skip",
            ت: "skip",
            q: "queue",
            st: "stop",
            ق: "stop",
            قف: "stop"
        };

        let content = message.content.trim();
        let args = [];
        let commandName = null;

        if (content.startsWith(prefix)) {
            // ✅ لو الرسالة بدأت بالبريفكس
            args = content.slice(prefix.length).trim().split(/ +/);
            commandName = args.shift().toLowerCase();
        } else {
            // ✅ لو مفيش بريفكس: جرب اعتبر أول كلمة هي الأمر
            args = content.split(/ +/);
            commandName = args.shift().toLowerCase();

            // شوف لو الأمر أو اختصاره موجود
            const realCommand = aliases[commandName] || commandName;
            if (!client.prefixHandler.getCommand(realCommand)) {
                return; // مش أمر - تجاهل
            }
            commandName = realCommand;
        }

        // Ignore empty commands
        if (!commandName) return;

        // ✅ استبدل بالاسم الحقيقي لو اختصار
        commandName = aliases[commandName] || commandName;

        // نفذ الأمر
        client.prefixHandler.executeCommand(message, commandName, args);
    },
};

// Helper function to check if message is in a setup channel
function isSetupChannel(message, client) {
    if (!client.setupMessages || !client.setupMessages.has(message.guildId)) {
        return false;
    }
    
    const setupData = client.setupMessages.get(message.guildId);
    return setupData.channelId === message.channelId;
}

// Handle messages in setup channels
async function handleSetupChannelMessage(message, client) {
    const setupData = client.setupMessages.get(message.guildId);
    
    // Don't delete the two embed messages
    if (message.id === setupData.playlistMessageId || message.id === setupData.nowPlayingMessageId) {
        return;
    }
    
    // If it's a bot message, delete it after a short delay
    if (message.author.bot) {
        try {
            setTimeout(async () => {
                try {
                    await message.delete();
                } catch (error) {
                    // Ignore errors (message might already be deleted)
                }
            }, 3000); // Delete bot messages after 3 seconds
        } catch (error) {
            console.error('Error deleting bot message in setup channel:', error);
        }
        return;
    }
    
    // If it's a user message, try to play it as music first, then delete
    try {
        await handleAutoPlay(message, client);
        
        // Delete the user message after processing
        setTimeout(async () => {
            try {
                await message.delete();
            } catch (error) {
                // Ignore errors (message might already be deleted or no permissions)
            }
        }, 1000); // Delete user message after 1 second
        
    } catch (error) {
        console.error('Error handling setup channel message:', error);
        // Still try to delete the message even if music processing failed
        try {
            await message.delete();
        } catch (deleteError) {
            // Ignore delete errors
        }
    }
}

async function handleAutoPlay(message, client) {
    const content = message.content.trim();
    
    // Skip empty messages or messages that are clearly not music requests
    if (!content || content.length > 500) return;
    
    // Check if it looks like a music request (URL or song search)
    const isURL = content.match(/^https?:\/\//i);
    const looksLikeSong = isURL || (!content.includes('?') && !content.includes('!') && 
                         !content.includes('@') && !content.includes('#') && 
                         content.length > 2 && content.split(' ').length <= 20);
    
    if (!looksLikeSong) return;
    
    // Check if user is in a voice channel
    if (!message.member?.voice?.channel) return;
    
    try {
        // Create a temporary interaction-like object for compatibility
        const fakeInteraction = {
            guild: message.guild,
            guildId: message.guild.id,
            member: message.member,
            user: message.author,
            channel: message.channel,
            options: {
                getString: () => content // ✅ ياخد الرسالة كلها
            },
            deferReply: async () => {
                // In setup channels, don't send loading messages to avoid clutter
                if (isSetupChannel(message, client)) {
                    return;
                }
                const loadingMsg = await message.reply('🎵 Loading...');
                fakeInteraction._loadingMessage = loadingMsg;
            },
            editReply: async (options) => {
                if (fakeInteraction._loadingMessage) {
                    await fakeInteraction._loadingMessage.edit(options);
                }
            }
        };
        
        // Use the play command logic
        const playCommand = client.commands.get('play');
        if (playCommand) {
            await playCommand.execute(fakeInteraction, client);
        }
        
    } catch (error) {
        console.error('Error in auto-play:', error);
    }
}
