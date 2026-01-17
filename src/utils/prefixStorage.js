// File: src/utils/prefixStorage.js
// Manages bot prefixes per guild

const fs = require('fs');
const path = require('path');

class PrefixStorage {
    constructor() {
        this.prefixFile = path.join(__dirname, '..', 'data', 'prefixes.json');
        this.prefixes = new Map();
        this.defaultPrefix = '!';
        this.loadPrefixes();
    }

    // Ensure data directory exists
    ensureDataDirectory() {
        const dataDir = path.dirname(this.prefixFile);
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
    }

    // Load prefixes from file
    loadPrefixes() {
        try {
            this.ensureDataDirectory();
            if (fs.existsSync(this.prefixFile)) {
                const data = fs.readFileSync(this.prefixFile, 'utf8');
                const prefixData = JSON.parse(data);
                this.prefixes = new Map(Object.entries(prefixData));
                console.log(`[PrefixStorage] ✅ Loaded ${this.prefixes.size} custom prefixes`);
            } else {
                console.log('[PrefixStorage] ℹ️ No prefix file found, using default prefix');
            }
        } catch (error) {
            console.error('[PrefixStorage] ❌ Error loading prefixes:', error.message);
            this.prefixes = new Map();
        }
    }

    // Save prefixes to file
    savePrefixes() {
        try {
            this.ensureDataDirectory();
            const prefixData = Object.fromEntries(this.prefixes);
            fs.writeFileSync(this.prefixFile, JSON.stringify(prefixData, null, 2));
            console.log(`[PrefixStorage] ✅ Saved ${this.prefixes.size} prefixes to file`);
        } catch (error) {
            console.error('[PrefixStorage] ❌ Error saving prefixes:', error.message);
        }
    }

    // Get prefix for a guild
    getPrefix(guildId) {
        return this.prefixes.get(guildId) || this.defaultPrefix;
    }

    // Set prefix for a guild
    setPrefix(guildId, prefix) {
        if (!guildId || !prefix) return false;
        
        // Validate prefix
        if (prefix.length > 5) return false; // Max 5 characters
        if (prefix.includes(' ') || prefix.includes('\n') || prefix.includes('\t')) return false; // No whitespace
        
        this.prefixes.set(guildId, prefix);
        this.savePrefixes();
        return true;
    }

    // Remove custom prefix for a guild (revert to default)
    removePrefix(guildId) {
        if (!guildId) return false;
        
        this.prefixes.delete(guildId);
        this.savePrefixes();
        return true;
    }

    // Get all prefixes
    getAllPrefixes() {
        return new Map(this.prefixes);
    }

    // Get default prefix
    getDefaultPrefix() {
        return this.defaultPrefix;
    }
}

module.exports = PrefixStorage;