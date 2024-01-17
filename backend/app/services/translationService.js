import dotenv from 'dotenv';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

class TranslationService {
    constructor() {}

    async translate(text, targetLanguage) {
        console.log('text', text, 'targetLanguage', targetLanguage)
        let params = new URLSearchParams();
        params.append('api-version', '3.0');
        params.append('to', targetLanguage);
        const response = await axios({
            baseURL: process.env.AZURE_TRANSLATION_ENDPOINT,
            url: '/translate',
            method: 'post',
            headers: {
                'Ocp-Apim-Subscription-Key': process.env.AZURE_TRANSLATION_API_KEY,
                'Ocp-Apim-Subscription-Region': process.env.AZURE_RESOURCE_REGION,
                'Content-type': 'application/json',
                'X-ClientTraceId': uuidv4().toString()
        },
        params: params,
        data: [{
            'text': text
        }],
        responseType: 'json'
        })
        const translatedText = response.data[0].translations[0].text;
        console.log('translatedText', translatedText)
        return translatedText
        // }).then(response => {
        //     // console.log('response', response)
        //     // console.log(response.data[0].translations[0].text);
        //     const translatedText = response.data[0].translations[0].text;
        //     console.log('translatedText', translatedText)
        //     return translatedText
        // }).catch(error => {
        //     console.log(error);
        //     return error;
        // });
    }
}

export default TranslationService;