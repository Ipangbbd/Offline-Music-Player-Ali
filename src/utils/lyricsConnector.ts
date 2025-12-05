
export const getLyrics = async (trackId: string): Promise<string> => {
    try {
        const response = await fetch('/lyrics.json');
        if (!response.ok) {
            return "Lyrics not available";
        }
        const lyricsData = await response.json();
        return lyricsData[trackId] || "Lyrics not available for this song.";
    } catch (error) {
        console.error("Failed to fetch lyrics:", error);
        return "Error loading lyrics.";
    }
};
