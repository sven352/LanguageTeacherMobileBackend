const levels = {
    "level1": "absolute beginner",
    "level2": "beginner",
    "level3": "intermediate",
    "level4": "intermediate",
    "level5": "advanced",
}

const categories = {
    "travel": {
        "public-transport": {
            "public-transport": {
                "at-the-station": {
                    "skills": [
                        // level 1
                        "ask for directions to the restroom",
                        "ask for directions to the exit",
                        // level 2
                        "ask for directions to the ticket counter",
                        "ask for directions to the platform",
                        // level 3
                        "ask for directions to the information desk",
                        "ask for directions to the lost and found office",
                        "ask for directions to the taxi stand",
                        "ask for directions to the bus stop",
                    ]
                },
                "at-the-ticket-counter": {
                    "skills": [
                        // level 1    
                        "ask for a ticket",
                        "specify the destination",
                        // level 2
                        "ask for a ticket for today/tomorrow",
                        "ask for a ticket for the next train",
                        "confirm the ticket price",
                        // level 3
                        "specify one-way or round-trip ticket",
                        "specify number of tickets",
                        "specify the class of the ticket",
                        "ask for the ticket price",
                        // level 4
                        "ask for a ticket for today/tomorrow morning/aftenoon/evening", 
                        "ask for a ticket for a specific time",
                        "ask for a ticket for a specific weekday",
                        "make a seat reservation (time, date, number of seats)",
                        "confirm payment method",
                        "specify number of adults and children",
                        "ask how long the ride is",
                        "ask about the arrival time",
                        // level 5
                        "ask for departure time",
                        "ask for platform number",
                        "ask for discounts (student, senior, family etc.)",
                        "ask for direction to your platform",
                        "ask for a refund",
                        "ask for recommended train pass for x days",
                        "ask for a map of the train network",
                        "organize luggage transport",
                        "make a seat reservation (window, aisle, together)",
                        "ask how long the ticket is valid",
                        "ask for information on connecting trains",
                        "inquire about the earliest train available",
                        "inquire about the latest train available",
                    ],                            
                },
                "at-the-platform": {
                    "skills": [
                        // level 2
                        "ask if this train goes to your destination",
                        "ask if you are on the right platform",
                    ],
                },
                "on-the-ride": {
                    "skills": [
                        // level 1
                        "ask if the seat is free",
                        "greet the ticket inspector when they come to check your ticket",
                        "thank a train attendant for their assistance before getting off the train",
                        // level 2
                        "ask if this train stops at your destination",
                        "respond to any simple questions the conductor might ask",
                        // level 3
                        "offer a seat to someone in need",
                        // level 4
                        "ask for help with luggage",
                        "ask if the next stop is your destination",
                        "ask for the estimated arrival time",
                        "inform that this seat is taken",
                        "ask if there is a restroom on the train",
                        // level 5
                        "politely ask a fellow passenger to switch seats",
                        "ask another passenger about their journey",
                        "ask if you can open the window",
                        "You are on the wrong train. Ask a fellow passenger for help.",
                        ],
                    },
                "at-the-information-desk": {
                    "skills": [
                        // level 2
                        "ask for a tourist map",
                        "ask for the train schedule",
                        // level 5
                        "report a lost item",
                    ]
                },
                "announcement": {
                    "skills": [
                        "understand changes in departure time",
                        "understand changes in platform",
                        "understand cancellation of a train",
                        "understand next stop",
                    ]
                },
            },
        },
    },
}

//                     "tasks": {
//                         "level1": [
//                             [
//                                 "Greet the ticket agent politely.", 
//                                 "Ask for a ticket to your destination",
//                                 "Thank the agent and say goodbye."
//                             ],
//                         ],
//                         "level2": [
//                             [
//                                 "Greet the ticket agent and ask for a ticket for the next train to your chosen city.",
//                                 "Confirm the ticket price and say thank you and goodbye."
//                             ],
//                             [
//                                 "Greet the ticket agent and ask for a ticket for today to your chosen city.",
//                                 "Confirm the ticket price and say thank you and goodbye."
//                             ],
//                             [
//                                 "Greet the ticket agent and ask for a ticket for tomorrow to your chosen city.",
//                                 "Confirm the ticket price and say thank you and goodbye."
//                             ],
//                         "level3": [
//                             [
//                                 "Greet the ticket agent and ask for a round-trip ticket to your destination.",
//                                 "Confirm that the ticket is for today"
//                             ],
//                             ]
//                         ],
//                         ]
//                     }
//                 }
//             }

//                     ]
//                     "level1": [["Great the ticket agend", "Ask for a ticket", "Say thank you and goodbye"]],
//                     "level2": [[
//                         "Greet the ticket agent and ask for a ticket to your chosen city.", 
//                         "Confirm the ticket price, thank the staff, and say goodbye."
//                     ],
//                     [
//                         "Greet and ask for a ticket for today to your chosen city.",
//                     ]
// ]],
//                     }


//                     "level1": [
//                         "Approach the ticket counter and greet the ticket agent politely.",
//                         "Ask for a one-way ticket to your destination, specifying the class (second).",
//                         "Inquire about the price of the ticket and confirm the payment method you can use (card).",
//                         "Request information on the next train's departure time to your destination and its platform number."
//                     ],
//                     "level2": [
//                         "Greet the ticket agent and request a round-trip ticket to your chosen destination for a specific time",
//                         "Ask if there are any discounts available (for students, seniors, etc.) that you might qualify for.",
//                         "Confirm the total cost of the ticket and complete the transaction by paying with cash.",
//                     ],
//                     "level3": [
//                         "Politely ask the ticket agent for help with using the self-service ticket machine nearby.",
//                         "Request information on any travel advisories or expected delays for trains to your destination.",
//                         "Inquire about seat reservation options and if it's possible to select a window or aisle seat.",
//                         "Thank the ticket agent and ask where to find the waiting area for your train’s platform."
//                     ],
//                     "level4": [
//                         "Approach the ticket counter and ask for a map of the train network or a timetable of train services.",
//                         "Inquire about the availability of weekly or monthly passes and their prices.",
//                         "Ask for details on how to travel to a specific landmark or area using the train system.",
//                         "Check the validity period of the ticket you wish to purchase and if it includes any transfers."
//                     ]



//                     level1: [
//                         "Approach the ticket counter and greet the ticket agent politely.",
//                         "Ask for a ticket",
//                         "Say thank you and goodbye"
//                         ]
//                     level2: [
//                         "Greet the ticket agent and ask for a ticket to your chosen city.",
//                         "Confirm the ticket price and ask if you need cash or if a card is acceptable.",
//                         "Thank the agent, pay for your ticket, collect it, and say goodbye."
//                     ],
//                     level3: [
//                         "Greet the ticket agent and request a round-trip ticket to your destination.",
//                         "Ask for information about the next available train times for today.",
//                         "Inquire about any available discounts, such as for students or seniors.",
//                         "Confirm the total price, make the payment, and ask for a receipt."
//                     ],
//                     level4: [
//                         "Approach the ticket counter and specify you want a first-class ticket to a specific city for tomorrow.",
//                         "Ask the agent about the departure times and if a seat reservation is needed.",
//                         "Inquire whether the ticket includes any amenities, like Wi-Fi or meals.",
//                         "Confirm the platform number, pay for the ticket using a card, and request a printed confirmation."
//                     ]   
//                     level5: [
//                         "Request two adult tickets and one child ticket for this weekend to a particular destination.",
//                         "Specify that you would like the return journey on Sunday evening and ask about seat availability.",
//                         "Inquire about family discounts or any special weekend rates.",
//                         "Confirm the travel dates, times, and seats, and ask about luggage allowances.",
//                         "Complete the transaction, collect all tickets, and request directions to the boarding area."
//                     ]          
//                     level6: [
//                         "Greet the ticket agent and request three different tickets: senior, adult, and child, mentioning the need for lower off-peak fares.",
//                         "Specify travel dates and ask about the best available times to minimize costs.",
//                         "Discuss first-class amenities and confirm if meals are included for the journey.",
//                         "Ask for seat reservations, ensuring all seats are together and preferably near amenities.",
//                         "Confirm all details of the journey, pay using a combination of vouchers and credit card, and request a detailed itinerary."
//                     ]                                               

//                     level2: 
//                     [
//                         "Greet the ticket agent.",
//                         "Ask for a one-way ticket to your destination.",
//                         ""
//                         "Inquire about the price of the ticket and the departure time of the next train.",
//                         "Thank the agent, pay for your ticket, and say goodbye."
//                     ]
                    
//                     Level 3:
//                     [
//                         "Greet the ticket agent and request a round-trip ticket to your destination for tomorrow. Specify that you prefer traveling in the morning.",
//                         "Ask if any discounts are available for students or early bookings and choose a payment method.",
//                         "Confirm the platform number and departure times for both the outbound and return trips, thank the agent, and leave."
//                     ]
                    
//                     # Level 4
//                     [
//                         "Politely ask the ticket agent for a first-class return ticket to your destination, mentioning the date and preferred time of travel.",
//                         "Discuss seat availability, asking for a window seat and inquire if meals are included with a first-class ticket.",
//                         "Finalize the purchase by confirming the total cost, paying with a credit card, and asking how early you need to be at the platform."
//                     ]
                    
//                     # Level 5
//                     [
//                         "Approach the ticket counter and specify you need two adult tickets and one child ticket to your destination for this weekend. Request seats together in second class.",
//                         "Ask about return ticket options for Sunday evening, and inquire about any family discounts or weekend special rates.",
//                         "Confirm all details including train times, platform, and car number, complete the transaction, and ask for directions to the nearest cafe."
//                     ]
                    
//                     # Level 6
//                     [
//                         "Greet the ticket agent and request three tickets: one senior, one adult, and one child, to your destination next week. Mention that you would prefer off-peak hours for lower prices.",
//                         "Ask for detailed information on the amenities available on board for first-class passengers and inquire if a meal service is available for the journey.",
//                         "Confirm all journey details meticulously, including seat numbers, car placement, and any transfer requirements. Pay with a combination of voucher and credit card, and request a printed itinerary."
//                     ]                    
//                 },
//                 }
//                 [
//                     "Approach the ticket counter and greet the ticket agent politely.",
//                     "Ask for a one-way ticket to your destination, specifying the class (second).",
//                     "Inquire about the price of the ticket and confirm the payment method you can use (card).",
//                     "Request information on the next train's departure time to your destination and its platform number."
//                 ],
//                 [
//                     "Greet the ticket agent and request a round-trip ticket to your chosen destination.",
//                     "Ask if there are any discounts available (for students, seniors, etc.) that you might qualify for.",
//                     "Confirm the total cost of the ticket and complete the transaction by paying with cash.",
//                 ],
//                 [
//                     "Politely ask the ticket agent for help with using the self-service ticket machine nearby.",
//                     "Request information on any travel advisories or expected delays for trains to your destination.",
//                     "Inquire about seat reservation options and if it's possible to select a window or aisle seat.",
//                     "Thank the ticket agent and ask where to find the waiting area for your train’s platform."
//                 ]
                
//                 [
//                     "Approach the ticket counter and ask for a map of the train network or a timetable of train services.",
//                     "Inquire about the availability of weekly or monthly passes and their prices.",
//                     "Ask for details on how to travel to a specific landmark or area using the train system.",
//                     "Check the validity period of the ticket you wish to purchase and if it includes any transfers."
//                 ]                
                
                
                
//                 [[
//                 "Approach the information desk at the train station and ask for the platform number for the train to your destination.",
//                 "Purchase a train ticket to your destination at the ticket counter.",
//                 "Find a seat on the train, and ask a fellow passenger if the seat next to them is free.",
//                 "Order a snack or drink from the train conductor or at the train café."
//             ],
//             [
//                 'Ask a station attendant where to find the ticket office to buy a ticket for your next train.',
//                 'Show your ticket to the conductor and confirm that you are on the right train to your destination.',
//                 'Request help from a fellow passenger to lift your luggage onto the overhead rack.'
//             ],
//             [
//                 'Order a simple meal like a sandwich at the train station café',
//                 'Ask a train attendant for an update on the train’s estimated arrival time.',
//                 'Identify and move to the quiet car on the train by asking directions from the conductor.'
//             ]
            
//             [
//                 'Ask the information desk how to get a refund or exchange a train ticket that you no longer need.',
//                 'Confirm the duration of your train journey with a ticket agent to plan your activities during the ride.',
//                 'Request a map of the train line from a station attendant to better understand your travel route.',
//                 'Engage in a brief interaction with a seat neighbor about whether the train is usually on time.'
//             ]            
//             [
//                 "Ask a fellow traveler how to connect to the train's Wi-Fi using simple phrases.",
//                 "Inquire about the next stop by asking a train attendant, using basic question forms.",
//                 "Politely ask a fellow passenger to switch seats so you can sit near the window.",
//                 "Ask for directions to the restroom on the train from a train attendant"
//             ]
            
//             [
//                 "Greet the ticket inspector when they come to check your ticket and respond to any simple questions they might ask.",
//                 "Ask another passenger where they got their magazine or book, expressing interest in a simple way.",
//                 "Request help with luggage from a fellow passenger or train staff member, using polite expressions.",
//                 "Check the time of arrival at your destination by asking a train staff member, practicing numbers and time"
//             ]
            
//             [
//                 "Find the lost and found office at the train station to inquire about a lost item, using basic descriptive words.",
//                 "Order a coffee at the train station café, specifying your preferences like sugar and milk.",
//                 "Ask a station staff member about train delays or schedule changes using simple future tense.",
//                 "Thank a train attendant for their assistance before getting off the train, using polite expressions and farewells"
//             ]
            
//             [
//                 "Find the taxi stand at the train station after arrival by asking directions from a station attendant.",
//                 "Ask another passenger about their journey, using simple past tense to inquire about where they have traveled from.",
//                 "At a newsstand inside the station, inquire about the price of a newspaper or magazine, practicing numbers and currency.",
//                 "Discuss with a fellow passenger about the weather at your destination, using basic weather vocabulary and expressions"
//             ]        
//         }
//     }
// }
// }

roleplay_tasks = {
    "public-transport": {
        "at-the-station": {
                "Ask for directions": ["ask for directions to the restroom",
                "ask for directions to the exit",
                "ask for directions to the ticket counter",
                "ask for directions to the platform",
                "ask for directions to the information desk",
                "ask for directions to the lost and found office",
                "ask for directions to the taxi stand",
                "ask for directions to the bus stop",
                ]
            
        },
        "at-the-ticket-counter": {
            "Beginner Level": {
                "Ask for a Basic Ticket": "Ask for a train ticket without specifying any details.",
                "Specify Ticket Type": "Ask for a one-way or round trip ticket."
            },
            "Elementary Level": {
                "Ask for a Ticket to a Specific Destination": "Ask for a train ticket to Paris.",
                "Ask for a Ticket for a Specific Time": "Ask for a train ticket for 2 PM.",
                "Ask for a Ticket for a Specific Day": "Ask for a train ticket for tomorrow."
            },
            "Intermediate Level": {
                "Choose Class": "Ask for a first class or second class ticket.",
                "Inquire About Student Discounts": "Ask if there is a student discount available.",
                "Inquire About Senior Discounts": "Ask if there is a senior discount available.",
                "Ask for a Return Ticket with Specific Return Time": "Ask for a round trip ticket with a return on the next day."
            },
            "Upper Intermediate Level": {
                "Inquire About Platform Number": "Ask which platform the train to Paris departs from.",
                "Inquire About Travel Duration": "Ask how long the trip to Paris will take.",
                "Ask if There Are Train Changes": "Ask if there are any train changes during the trip to Paris.",
                "Inquire About Luggage Storage": "Ask if there is space to store luggage on the train."
            },
            "Advanced Level": {
                "Request a Window Seat": "Ask if you can have a window seat.",
                "Request an Aisle Seat": "Ask if you can have an aisle seat.",
                "Inquire About Wi-Fi Availability": "Ask if there is Wi-Fi available on the train.",
                "Inquire About Food Services": "Ask if there is a dining car or food service on the train.",
                "Request Assistance with Luggage": "Ask if someone can help you with your luggage."
            },
            "Proficient Level": {
                "Request a Multi-Destination Itinerary": "Ask for a ticket that allows you to stop in Lyon before going to Paris.",
                "Handle a Ticket Cancellation": "Ask how to get a refund if you need to cancel your ticket.",
                "Resolve a Problem with the Ticket": "Explain that there is an issue with your ticket and ask for assistance.",
                "Inquire About Ticket Exchange Policies": "Ask what the policy is for exchanging a ticket for a different time or date."
            }
        },
        "at-the-platform": {
            "skills": [
                "ask if this train goes to your destination",
                "ask if you are on the right platform"
            ]
        },
        "on-the-ride": {
            "skills": [
                "ask if the seat is free",
                "greet the ticket inspector when they come to check your ticket",
                "thank a train attendant for their assistance before getting off the train",
                "ask if this train stops at your destination",
                "respond to any simple questions the conductor might ask",
                "offer a seat to someone in need",
                "ask for help with luggage",
                "ask if the next stop is your destination",
                "ask for the estimated arrival time",
                "inform that this seat is taken",
                "ask if there is a restroom on the train",
                "politely ask a fellow passenger to switch seats",
                "ask another passenger about their journey",
                "ask if you can open the window",
                "You are on the wrong train. Ask a fellow passenger for help."
            ]
        },
        "at-the-information-desk": {
            "skills": [
                "ask for a tourist map",
                "ask for the train schedule",
                "report a lost item"
            ]
        },
        "announcement": {
            "skills": [
                "understand changes in departure time",
                "understand changes in platform",
                "understand cancellation of a train",
                "understand next stop"
            ]
        }
    }
}
