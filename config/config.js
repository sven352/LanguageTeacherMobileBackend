const settings = {
    "development": {
        "AZURE": {
            "AZURE_SPEECH_REGION": "switzerlandnorth",
            "AZURE_SPEECH_VOICE": {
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
        "FRONTEND_URL": "http://localhost:5173/",
        "BACKEND_URL": "http://localhost:8000/"
        // "BACKEND_URL": "http://192.168.1.112:8000/"
    },
    "production": {
        "AZURE": {
            "AZURE_SPEECH_REGION": "switzerlandnorth",
            "AZURE_SPEECH_VOICE": {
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
        "BACKEND_URL": "https://SERVER_IP_ADDRESS/",  //TODO check if this is correct
    }
};


const config = settings[process.env.NODE_ENV || "development"];

export default config