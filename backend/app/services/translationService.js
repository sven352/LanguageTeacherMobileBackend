import dotenv from 'dotenv';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

class TranslationService {
    constructor() {}

    async translate(text, targetLanguage) {
        let params = new URLSearchParams();
        params.append('api-version', '3.0');
        params.append('to', targetLanguage);
        axios.post({
            baseURL: process.env.AZURE_TRANSLATE_ENDPOINT,
            url: '/translate',
            headers: {
                'Ocp-Apim-Subscription-Key': process.env.AZURE_TRANSLATE_KEY,
                'Ocp-Apim-Subscription-Region': process.env.AZURE_TRANSLATE_REGION,
                'Content-type': 'application/json',
                'X-ClientTraceId': uuidv4().toString()
        },
        params: params,
        data: [{
            'text': text
        }],
        responseType: 'json'
        }).then(response => {
            console.log(response.data[0].translations[0].text);
            return response.data[0].translations[0].text;
        }).catch(error => {
            console.log(error);
            return error;
        });
    }
}

export default TranslationService;