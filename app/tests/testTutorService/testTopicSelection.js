import topicSelection from "../../services/tutor/nodes/topicSelection.js"
import connectMongoDB, { disconnectMongoDB } from "../../db/mongodbConnection.js";
const mongoose = require('mongoose');

const testDB = async () => {
  await connectMongoDB();
  const result = await topicSelection({"state": {}}, {"configurable": {}});

  
  await disconnectMongoDB();
  process.exit(0);
};

testDB();