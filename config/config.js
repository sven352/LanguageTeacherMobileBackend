const settings = {
    "development": {
        "AZURE": {
            "AZURE_SPEECH_REGION": "switzerlandnorth",
            "AZURE_SPEECH_VOICE": {
                "en": "en-US-DavisNeural",
                "us": "en-Us-DavisNeural",
                "gb": "en-GB-SoniaNeural",
                "de": "de-DE-BerndNeural", // "fr-FR-AlainNeural", // "de-DE-FlorianNeural", // TODO: why app fails, if invalid voice is set?
                "fr": "fr-CH-ArianeNeural", //"fr-FR-RemyMultilingualNeural",
                "it": "it-IT-GiuseppeNeural",
                "es": "es-ES-ArnauNeural",
                "pt": "pt-PT-RaquelNeural",
                "ru": "ru-RU-DmitryNeural",
                "jp": "ja-JP-KeitaNeural",
                "cn": "zh-CN-YunxiNeural",
            }

        },
        "FRONTEND_URL": "http://localhost:8081/",
        "BACKEND_URL": "http://localhost:8000/",
        "FILE_UPLOAD_LIMIT": "10mb",
        // "BACKEND_URL": "http://192.168.1.112:8000/"
    },
    "production": {
        "AZURE": {
            "AZURE_SPEECH_REGION": "switzerlandnorth",
            "AZURE_SPEECH_VOICE": {
                "en": "en-US-DavisNeural",
                "us": "en-Us-DavisNeural",
                "gb": "en-GB-SoniaNeural",
                "de": "de-DE-ConradNeural", // "fr-FR-AlainNeural", // "de-DE-FlorianNeural",
                "fr": "fr-CH-FabriceNeural",
                "it": "it-IT-GiuseppeNeural",
                "es": "es-ES-ArnauNeural",
                "pt": "pt-PT-RaquelNeural",
                "ru": "ru-RU-DmitryNeural",
                "jp": "ja-JP-KeitaNeural",
                "cn": "zh-CN-YunxiNeural",
            }

        },
        "FRONTEND_URL": "https://www.lingolabs.io/",
        "BACKEND_URL": "https://www.lingolabs.io/api/",
        "FILE_UPLOAD_LIMIT": "10mb",
    }
};


const config = settings[process.env.NODE_ENV || "development"];

// Helper function to get allowed origins for CORS
const getAllowedOrigins = () => {
    const origins = [
        'http://localhost:8081',
        config.FRONTEND_URL,
        'https://lingolabs.io',
        'https://www.lingolabs.io'
    ];
    
    // Add local dev IP from environment variable (development only)
    if (process.env.NODE_ENV !== 'production' && process.env.LOCAL_DEV_IP) {
        origins.push(`http://${process.env.LOCAL_DEV_IP}:8081`);
    }
    
    // Filter out undefined/null and remove duplicates
    return [...new Set(origins.filter(Boolean))];
};

config.getAllowedOrigins = getAllowedOrigins;

export default config