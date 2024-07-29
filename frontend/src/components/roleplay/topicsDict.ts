// const categories = ["Travel", "Work"] //, "EverydayLife", "Socializing", "School", "Education", "Emergency",
//"HealthAndWellness", "CultureAndCustoms", "Technology"];

const topicsDict: { [key: string]: { [key: string]: string[] } } = {
  // "Travel": ["At the ticket counter", "At the platform", "On the train", "At the information desk", "At the station"],
  "Travel": {
    "Airport and flights": ["Checking in", "Security check", "Boarding", "During the flight", "Disembarkation", "Declaring goods", "Lost luggage", "Passport control"], 
    "Accomodation": ["Booking a room", "Checking in", "Room service", "Complaints and requests", "Checking out"], 
    "Public transport": ["At the ticket counter", "At the platform", "On the ride", "At the station"], 
    "Road trips": ["Renting a car", "At the gas station", "Having a breakdown", "At the toll booth", "At the rest stop"], 
    "Taxi": ["Hailing a taxi", "Giving directions", "At the destination"], 
    "Going out": ["Making a reservation / getting a table", "Ordering food and drinks", "Dealing with dietary restrictions/preferences", "Handling the bill"], 
    "Sightseeing": ["Asking about tourist attractions", "Guided tour", "Describing experiences", "At the museum", "At the zoo", "At the gallery", "At the park", "At the historical site"], 
    // "Socializing": ["Meeting new people", "Smalltalk with locals", "Making friends"], 
    "Socializing": ["Smalltalk with locals", "at the party", "at the bar", "at the cafe", "on a date", "at the park", "at the beach"],
    "Emergencies": ["Helping someone in need", "Asking for help",  "Reporting a crime", "Reporting a fire", "Reporting an accident", "Reporting a medical emergency"], 
    "Daily life": ["At the grocery store", "At the post office", "At the bank", "At the pharmacy", "At the laundromat"]
  },
  "Work": {
    "Finding a job": ["Job interview", "Interview follow-up", "First day at work"],
    "Office": ["Networking", "Negotiating", "Business and client interactions", "Performance review", "Conflict resolution"],
  }
  // "Travel": ["Hotel", "Airport", "Train", "Bus", "Taxi", "Car", "Restaurant", "Bar", "Cafe", "Shopping", "Directions", "Smalltalk with locals"],
  // "Work": ["Office", "Meeting", "Interview", "Email", "Phone", "Presentation", "BusinessTrip", "Job", "Colleagues", "Workplace"],
  // "EverydayLife": ["Family", "Friends", "Hobbies", "Food", "Shopping", "Weather", "Home", "Garden", "Pets", "Neighborhood"],
  // "Socializing": ["Party", "Bar", "Cafe", "Club", "Concert", "Event", "Date", "Meeting", "Wedding", "Funeral"],
  // "School": ["Classroom", "Teacher", "Student", "Homework", "Exam", "Library", "SchoolTrip", "Bullying", "Graduation", "Recess"],
  // "Education": ["University", "College", "Course", "Degree", "Diploma", "Lecture", "Seminar", "Thesis", "Research", "Study"],
  // "Emergency": ["Hospital", "Police", "Fire", "Ambulance", "Accident", "Injury", "EmergencyCall", "FirstAid", "Natural disaster", "Robbery"],
  // "HealthAndWellness": ["Doctor", "Dentist", "Pharmacy", "Therapist", "Gym", "Yoga", "Meditation", "Diet", "Nutrition", "Sleep"],
  // "CultureAndCustoms": ["Traditions", "Festivals", "Holidays", "Religion", "Ceremony", "Wedding", "Funeral", "Customs", "Etiquette", "Superstitions"],
  // "Technology": ["Computer", "Smartphone", "Tablet", "Internet", "SocialMedia", "Email", "Software", "Hardware", "Programming", "Gaming"]
};


export { topicsDict };