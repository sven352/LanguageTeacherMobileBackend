const settings = {
    "development": {
        "AZURE": {
            "AZURE_SPEECH_REGION": "switzerlandnorth",
            "AZURE_SPEECH_VOICE": {
                "us": "en-Us-DavisNeural",
                "de": "fr-FR-AlainNeural", // "de-DE-FlorianNeural",
                "fr": "fr-FR-RemyMultilingualNeural",
                "it": "it-IT-GiuseppeNeural",
                "es": "es-ES-ArnauNeural",
                "pt": "pt-PT-RaquelNeural",
                "ru": "ru-RU-DmitryNeural",
                "jp": "ja-JP-KeitaNeural",
                "cn": "zh-CN-YunxiNeural",
            }

        }

    },
};

const config = settings["development"]

export default config