const convertBlobToArrayBuffer = async (blob: Blob) => {
  return blob.arrayBuffer();
};

const concatenateWavBuffers = (buffer1: ArrayBuffer, buffer2: ArrayBuffer) => {
  // Assuming 44 bytes header for standard WAV files
  const headerSize = 44;

  // Extract the data from both buffers, skipping the header for the second buffer
  const data1 = buffer1.slice(headerSize);
  const data2 = buffer2.slice(headerSize);

  // Calculate the new data length (minus the header size)
  const dataLength = data1.byteLength + data2.byteLength;

  // Create a new buffer to hold the concatenated data + one header
  const concatenatedBuffer = new Uint8Array(headerSize + dataLength);

  // Copy the header from the first buffer
  concatenatedBuffer.set(new Uint8Array(buffer1.slice(0, headerSize)), 0);

  // Copy the data from both buffers
  concatenatedBuffer.set(new Uint8Array(data1), headerSize);
  concatenatedBuffer.set(new Uint8Array(data2), headerSize + data1.byteLength);

  // Adjust the data size in the header (bytes 4-7 in the header)
  const totalSize = dataLength + headerSize - 8;
  concatenatedBuffer[4] = totalSize & 0xff;
  concatenatedBuffer[5] = (totalSize >> 8) & 0xff;
  concatenatedBuffer[6] = (totalSize >> 16) & 0xff;
  concatenatedBuffer[7] = (totalSize >> 24) & 0xff;

  // Adjust the subchunk2 size (data size, bytes 40-43 in the header)
  concatenatedBuffer[40] = dataLength & 0xff;
  concatenatedBuffer[41] = (dataLength >> 8) & 0xff;
  concatenatedBuffer[42] = (dataLength >> 16) & 0xff;
  concatenatedBuffer[43] = (dataLength >> 24) & 0xff;

  return concatenatedBuffer.buffer;
};

export { convertBlobToArrayBuffer, concatenateWavBuffers };
