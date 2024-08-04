function generateObjectID() {
  const timestamp = Math.floor(new Date().getTime() / 1000).toString(16);
  const machineId = Math.random().toString(16).substring(2, 8);
  const processId = Math.random().toString(16).substring(2, 6);
  const counter = Math.random().toString(16).substring(2, 8);
  return timestamp + machineId + processId + counter;
}

export default generateObjectID;
