// File: src/commands/music/play.js
const { SlashCommandBuilder } = require('@discordjs/builders');
const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const { QueryType, QueryResolver } = require('discord-player');
const spotifyArtwork = require('../../utils/spotifyArtwork');
const { formatPlaylistDuration, formatTrackDuration } = require('../../utils/formatDuration');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('play')
        .setDescription('Plays a song or adds it to the queue.')
        .addStringOption(option =>
            option.setName('query')
                .setDescription('Song name, URL, or YouTube playlist URL')
                .setRequired(true)),
    async execute(interaction, client) {
        await interaction.deferReply();

// 🔒 Check DJ role or Administrator
const djRoleId = process.env.DJ_ROLE_ID;
const member = interaction.member; // ✅ تعريف مرة واحدة

if (
    !member.permissions.has(PermissionsBitField.Flags.Administrator) &&
    (!djRoleId || !member.roles.cache.has(djRoleId))
) {
    return interaction.reply({
        content: '❌ | You need the DJ role or Administrator permission to use this command!',
        ephemeral: true,
    });
}

if (!member.voice.channel) {
    return interaction.editReply({
        content: '❌ | You need to be in a voice channel to play music!',
        ephemeral: true,
    });
}
        const existingQueue = client.player.nodes.get(interaction.guildId);
        if (existingQueue && existingQueue.connection && member.voice.channelId !== existingQueue.connection.joinConfig.channelId) {
            return interaction.editReply({ content: '❌ | You need to be in the same voice channel as the bot!', ephemeral: true });
        }

        let query;
        if (interaction.options && interaction.options.getString) {
            query = interaction.options.getString('query');
        } else if (interaction.args) {
            query = interaction.args.join(" ");
        } else {
            query = null;
        }

        if (!query) {
            return interaction.editReply({ content: '❌ | You must provide a search query or URL.', ephemeral: true });
        }

        try {
            const isURL = query.match(/^https?:\/\//i);
            const isSoundCloud = query.includes('soundcloud.com');
            const isSpotify = query.includes('spotify.com');
            const isYouTube = query.includes('youtube.com') || query.includes('youtu.be');
            const isYouTubePlaylist = isYouTube && (query.includes('list=') || query.includes('playlist?'));

            let searchEngine = QueryType.AUTO;
            if (isURL) {
                if (isSoundCloud) {
                    searchEngine = QueryType.SOUNDCLOUD_SEARCH;
                } else if (isSpotify) {
                    if (QueryResolver.regex.spotifySongRegex.test(query)) {
                        searchEngine = QueryType.SPOTIFY_SONG;
                    } else if (QueryResolver.regex.spotifyAlbumRegex.test(query)) {
                        searchEngine = QueryType.SPOTIFY_ALBUM;
                    } else if (QueryResolver.regex.spotifyPlaylistRegex.test(query)) {
                        searchEngine = QueryType.SPOTIFY_PLAYLIST;
                    } else {
                        searchEngine = QueryType.SPOTIFY_SEARCH;
                    }
                } else if (isYouTubePlaylist) {
                    searchEngine = QueryType.YOUTUBE_PLAYLIST;
                } else if (isYouTube) {
                    searchEngine = QueryType.YOUTUBE_SEARCH;
                }
            }

            console.log(`[Player] Searching for "${query}" using ${searchEngine} engine`);

            let searchResult;
            try {
                searchResult = await client.player.search(query, {
                    requestedBy: interaction.user,
                    searchEngine: searchEngine
                });
            } catch (searchError) {
                if (searchError.message && searchError.message.includes('CompositeVideoPrimaryInfo')) {
                    console.warn(`[Player] YouTube parsing warning: ${searchError.message}`);
                    searchResult = searchError.result || null;
                } else {
                    throw searchError;
                }
            }

            if (!searchResult || !searchResult.tracks || searchResult.tracks.length === 0) {
                return interaction.editReply({ content: `❌ | No results found for "${query}"!`, ephemeral: true });
            }

            const queue = client.player.nodes.create(interaction.guild, {
                metadata: {
                    channel: interaction.channel,
                    client: interaction.guild.members.me,
                    requestedBy: interaction.user,
                },
                selfDeaf: true,
                volume: 80,
                leaveOnEmpty: false,
                leaveOnEmptyCooldown: 60000,
                leaveOnEnd: false,
                leaveOnEndCooldown: 60000,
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

            if (!queue.connection) {
                try {
                    await queue.connect(member.voice.channel);
                } catch (e) {
                    console.error("Failed to connect:", e);
                    client.player.nodes.delete(interaction.guildId);
                    return interaction.editReply({ content: '❌ | Could not join your voice channel!', ephemeral: true });
                }
            }

            if (searchResult.playlist) {
                queue.addTrack(searchResult.tracks);
                if (!queue.isPlaying()) await queue.node.play();

                const trackCount = searchResult.tracks.length;
                const playlistEmbed = new EmbedBuilder()
                    .setColor('#2F3136')
                    .setTitle(`☑ | Playlist Added - ${trackCount} Track${trackCount !== 1 ? 's' : ''}`)
                    .setDescription(`**${searchResult.playlist.title}**\n🎵 Loaded **${trackCount}** track${trackCount !== 1 ? 's' : ''}!`)
                    .setFooter({ text: `Requested by ${interaction.user.tag}` })


                if (searchResult.playlist.thumbnail) {
                    playlistEmbed.setThumbnail(searchResult.playlist.thumbnail);
                }

                await interaction.editReply({ embeds: [playlistEmbed] });
            } else {
                const track = searchResult.tracks[0];
                queue.addTrack(track);
                if (!queue.isPlaying()) await queue.node.play();

                const embed = new EmbedBuilder()
                    .setColor('#2F3136')
                    .setDescription(`☑ | Added **[${track.title}](${track.url})** to the queue.`)
                    .setFooter({ 
                        text: `- ${track.requestedBy.tag}`, 
                        iconURL: track.requestedBy.displayAvatarURL() 
                    });

                if (track.thumbnail) {
                    embed.setThumbnail(track.thumbnail);
                }

                const replyMessage = await interaction.editReply({ embeds: [embed] });

                setTimeout(() => {
                    try {
                        replyMessage.delete().catch(() => {});
                    } catch (error) {
                        console.error("Failed to auto-delete 'Added to Queue' message:", error);
                    }
                }, 10000);
            }

        } catch (error) {
            console.error('Error in play command:', error);
            await interaction.editReply({ content: '❌ | Error while trying to play the song.', ephemeral: true });
        }
    },
};
