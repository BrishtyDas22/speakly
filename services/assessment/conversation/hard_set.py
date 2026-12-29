"""Hard relevance test set: does the answer answer the question that was asked?

Written by hand in spoken style. Label 1 = answers the question. Label 0 = does not: either 'hard' (same general
topic area, but a different question, such as an evening routine for "how do you start your working day") or 'off'
(unrelated). The hard negatives are what an embedding-similarity check cannot separate.
Small (50 items), written by one person, so use it to compare methods, not to claim accuracy.
"""

QUESTIONS = {
    "start": ("How do you usually start your working day?", "my morning routine and what I do first at work"),
    "meeting": (
        "Tell me about a recent meeting you attended and what was decided.",
        "a work meeting, the topics discussed and the decisions made",
    ),
    "file": (
        "Imagine you need a colleague to send you a file today. What would you say to them?",
        "asking a colleague politely to send me a file",
    ),
    "books": ("Do you prefer e-books or printed books?", "which I prefer, e-books or printed books, and why"),
    "problem": ("Describe a problem you faced at work and how you solved it.", "a work problem and how I solved it"),
}

# (question key, answer, label, kind)
ITEMS = [
    ("start", "I usually arrive at the office around nine and first I check my emails.", 1, "answer"),
    ("start", "In the morning I make tea then I look at my tasks for the day.", 1, "answer"),
    ("start", "First thing I read the messages from my team and plan what to do.", 1, "answer"),
    ("start", "I start my day with a short stand up meeting with my team.", 1, "answer"),
    ("start", "Um I reach office, I open my laptop and I see my calendar first.", 1, "answer"),
    ("start", "I go I go to my home eat rest sleep and then watch TV", 0, "hard"),
    ("start", "After work I usually go to the gym and cook dinner for my family.", 0, "hard"),
    ("start", "On weekends I wake up late and I relax at home.", 0, "hard"),
    ("start", "My favourite football team won the match yesterday.", 0, "off"),
    ("start", "The weather is very hot and I like ice cream.", 0, "off"),
    ("meeting", "Last week we had a project meeting and we decided to move the deadline to Friday.", 1, "answer"),
    (
        "meeting",
        "Yesterday I attended a team meeting, we talked about the budget and agreed to hire one more person.",
        1,
        "answer",
    ),
    ("meeting", "In the client meeting on Monday we decided that I will send the proposal.", 1, "answer"),
    ("meeting", "We discussed the new website and the manager decided to start the design next month.", 1, "answer"),
    ("meeting", "The meeting was about sales, and we decided to focus on two main products.", 1, "answer"),
    ("meeting", "I think meetings are sometimes too long and boring.", 0, "hard"),
    ("meeting", "I want to schedule a meeting with my manager next week.", 0, "hard"),
    ("meeting", "Our office has a meeting room on the second floor.", 0, "hard"),
    ("meeting", "I like to cook rice and curry on Fridays.", 0, "off"),
    ("meeting", "My brother lives in Dubai and works as an engineer.", 0, "off"),
    ("file", "Could you please send me the file today?", 1, "answer"),
    ("file", "Hi, would you mind sending me the report file when you have time today?", 1, "answer"),
    ("file", "Excuse me, can you send me that file by this afternoon please?", 1, "answer"),
    ("file", "I would say, hello, could you share the document with me today, thank you.", 1, "answer"),
    ("file", "Please send me the file today if possible.", 1, "answer"),
    ("file", "The file is very large and it has many pages.", 0, "hard"),
    ("file", "I usually save my files in a folder on my computer.", 0, "hard"),
    ("file", "My colleague sent me a file yesterday and I read it.", 0, "hard"),
    ("file", "I went to the market to buy vegetables.", 0, "off"),
    ("file", "Cricket is the most popular sport in my country.", 0, "off"),
    ("books", "I prefer printed books because I can focus better and my eyes do not get tired.", 1, "answer"),
    ("books", "I like e-books more because I can carry many books in my phone.", 1, "answer"),
    ("books", "I use both but mostly printed books, I like the smell of paper.", 1, "answer"),
    ("books", "E-books are cheaper so I prefer them.", 1, "answer"),
    ("books", "Printed books for me, I can write notes on the pages.", 1, "answer"),
    ("books", "I read a book last month about history and it was very interesting.", 0, "hard"),
    ("books", "My favourite writer writes simple stories about village life.", 0, "hard"),
    ("books", "I read for one hour before sleeping every day.", 0, "hard"),
    ("books", "I will finish the project report tomorrow.", 0, "off"),
    ("books", "The traffic in Dhaka is very bad in the morning.", 0, "off"),
    (
        "problem",
        "Last month our server went down and I fixed it by restarting the database and checking the logs.",
        1,
        "answer",
    ),
    ("problem", "I had a problem with a late delivery and I called the supplier and found another one.", 1, "answer"),
    ("problem", "A client was unhappy about a bug so I stayed late and solved it quickly.", 1, "answer"),
    ("problem", "We had a conflict in our team about the work, I talked with everyone and made a plan.", 1, "answer"),
    ("problem", "My code was very slow, I found the problem in one function and made it faster.", 1, "answer"),
    ("problem", "I like my job because my team is very friendly.", 0, "hard"),
    ("problem", "Problems are part of every job, you cannot avoid them.", 0, "hard"),
    ("problem", "I usually start work at nine and finish at six.", 0, "hard"),
    ("problem", "I went to Cox's Bazar with my family last winter.", 0, "off"),
    ("problem", "Thank you for your help with this.", 0, "off"),
]


# A second set with different questions, written after the first, used to check the methods on unseen items.
QUESTIONS_FRESH = {
    "greet": ("Introduce yourself to a new colleague.", "introducing myself: my name, my role and what I do"),
    "deadline": ("Your manager asks why a task is late. What do you say?", "explaining politely why the task is late"),
    "weekend": ("What do you usually do on weekends?", "my weekend activities"),
}
ITEMS_FRESH = [
    ("greet", "Hi, my name is Rafiq, I am a sales executive and I just joined the company.", 1, "answer"),
    (
        "greet",
        "Hello, nice to meet you, I am Nadia and I work as a software developer in the backend team.",
        1,
        "answer",
    ),
    ("greet", "Hi everyone I am Karim, I manage the projects here.", 1, "answer"),
    ("greet", "Hello, I am new here, my name is Sumi and I will work in marketing.", 1, "answer"),
    ("greet", "Good morning, let me introduce myself, I am Imran from the finance team.", 1, "answer"),
    ("greet", "I think new colleagues should get a welcome gift.", 0, "hard"),
    ("greet", "My last colleague was very friendly and helped me a lot.", 0, "hard"),
    ("greet", "The office is on the fifth floor near the lift.", 0, "hard"),
    ("greet", "I bought a new phone yesterday.", 0, "off"),
    ("greet", "It is raining heavily in Chittagong today.", 0, "off"),
    (
        "deadline",
        "I am sorry, the task is late because the client changed the requirements, I will finish it by tomorrow.",
        1,
        "answer",
    ),
    (
        "deadline",
        "Sorry for the delay, I was waiting for some data from the other team, I can deliver it tomorrow morning.",
        1,
        "answer",
    ),
    ("deadline", "I apologize, I was sick for two days and that is why it is late.", 1, "answer"),
    (
        "deadline",
        "Sorry sir, the system was down yesterday so I could not complete it, I will do it today.",
        1,
        "answer",
    ),
    ("deadline", "I understand it is late, I underestimated the work and I need one more day.", 1, "answer"),
    ("deadline", "Deadlines are important for every project.", 0, "hard"),
    ("deadline", "My manager is very strict about time.", 0, "hard"),
    ("deadline", "I have many tasks this week and a meeting at three.", 0, "hard"),
    ("deadline", "I like to watch cricket in the evening.", 0, "off"),
    ("deadline", "My sister is studying at university.", 0, "off"),
    ("weekend", "On weekends I usually visit my parents and we eat lunch together.", 1, "answer"),
    ("weekend", "I play football with my friends on Friday and then I rest at home.", 1, "answer"),
    ("weekend", "Mostly I sleep late, watch movies and sometimes I go shopping.", 1, "answer"),
    ("weekend", "I like to go for a walk in the park and read books on Saturday.", 1, "answer"),
    ("weekend", "I cook some special food and I meet my relatives.", 1, "answer"),
    ("weekend", "Weekends are better than weekdays because there is less traffic.", 0, "hard"),
    ("weekend", "I think everyone needs two days off every week.", 0, "hard"),
    ("weekend", "On weekdays I wake up at six and go to office by bus.", 0, "hard"),
    ("weekend", "The new project starts next Monday.", 0, "off"),
    ("weekend", "I forgot to send the email.", 0, "off"),
]
