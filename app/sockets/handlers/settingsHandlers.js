import { SETTINGS_EVENTS } from "../events/settingsEvents.js";

const handleUpdateStudyLanguage = (socket, io) => async (data) => {
  const { studyLanguage } = data;
  if (studyLanguage) {
    console.log(`[updateStudyLanguage] Updating from ${socket.studyLanguage} to ${studyLanguage}`);
    socket.studyLanguage = studyLanguage;
    if (socket.botService) {
      socket.botService.studyLanguage = studyLanguage;
    }
    socket.emit(SETTINGS_EVENTS.STUDYLANGUAGE_UPDATED, { studyLanguage });
  }
}


export default {
  handleUpdateStudyLanguage,
};