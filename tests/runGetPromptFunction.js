import settingsController from "../app/api/controllers/settingsController.js"; // Replace with the actual path

// Call the getPromptText function
settingsController.getPromptText(null, {
  status: (statusCode) => ({
    json: (response) => {
      console.log(response); // Log the response
    },
  }),
});
