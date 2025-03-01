import createAgentGraph from "../../services/tutor/tutorService.js";
import connectMongoDB, { disconnectMongoDB } from "../../db/mongodbConnection.js";
import { ObjectId } from "mongodb";
import UserCorpus from "../../models/UserCorpus.js";
import Corpus from "../../models/Corpus.js";
import Content from "../../models/Content.js";


const test = async () => {
    await connectMongoDB();
    const tutor = await createAgentGraph();
    const input = {}
    const configurable = {
        userId: new ObjectId("60d8e5c9e0b4b80015f9d7b2"),
        studyLanguage: "fr",
        uiLanguage: "de",
        thread_id: "1",
    }
    const result = await tutor.invoke(input, {configurable})
    
    console.log(result);
    // await Corpus.deleteMany({});
    // await UserCorpus.deleteMany({});
    // await Content.deleteMany({});
    // await disconnectMongoDB();
    process.exit(0);
    };

test();