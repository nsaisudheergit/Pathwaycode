import { InterviewQuestionItem } from '../types';

export const extraInterviewQuestionsBySpecialization: Record<string, InterviewQuestionItem[]> = {
  'Software Engineering & Tech': [
    {
      id: 'int_swe_hr_1',
      specialization: 'Software Engineering & Tech',
      type: 'HR',
      role: 'Full Stack Software Engineer',
      title: 'Learning From Code Feedback',
      question:
        'Tell me about a time a classmate, mentor, or teammate suggested a better way to write your code. How did you respond, and what did you learn?',
      promptContext:
        'Checks openness to feedback, teamwork, and willingness to learn.',
      expectedKeyPoints: [
        'Listens calmly without taking feedback personally',
        'Explains the change made to improve the code',
        'Shares one habit gained for future projects',
      ],
      modelAnswer: `During a group project, a teammate pointed out that my API endpoint was repeating the same validation logic in three files. Instead of feeling defensive, I asked for tips, moved the validation into one reusable helper function, and tested it together. Now I always look for repeated code before opening a pull request.`,
    },
    {
      id: 'int_swe_case_1',
      specialization: 'Software Engineering & Tech',
      type: 'Case-based',
      role: 'Backend Systems Engineer',
      title: 'Speeding Up a Slow Product Page',
      question:
        'Suppose a shopping website takes 5 seconds to load its home page because it fetches the same popular products from the database every time. What are two simple ways to make it much faster?',
      promptContext:
        'Tests basic caching and performance awareness in plain terms.',
      expectedKeyPoints: [
        'Store popular product data in a fast cache (like Redis) instead of hitting the database every time',
        'Load only what fits on screen first (pagination) and optimize image sizes',
        'Check slow database queries with basic indexing',
      ],
      modelAnswer: `First, I would save the popular products list in an in-memory cache like Redis for a few minutes so the server does not query the main database for every visitor. Second, I would compress images and load only the first 20 items using pagination instead of fetching hundreds at once.`,
    },
  ],

  'AI & Data Science': [
    {
      id: 'int_ai_hr_1',
      specialization: 'AI & Data Science',
      type: 'HR',
      role: 'Machine Learning Engineer',
      title: 'Explaining AI Simply to Non-Tech People',
      question:
        'How would you explain to a non-technical manager why an AI model can sometimes make mistakes and why 100% accuracy is rare?',
      promptContext:
        'Checks clear, jargon-free communication about real-world data.',
      expectedKeyPoints: [
        'Explains that models learn patterns from past examples rather than following rigid rules',
        'Notes that real-world data can be noisy or incomplete',
        'Suggests keeping a human check for uncertain cases',
      ],
      modelAnswer: `I would compare an AI model to a student learning from past practice tests: if real-world situations look slightly different or messy, it can still guess wrong occasionally. Because of that, I recommend using AI to handle clear, confident cases while letting a team member review tricky or low-confidence ones.`,
    },
    {
      id: 'int_ai_sit_1',
      specialization: 'AI & Data Science',
      type: 'Situational',
      role: 'Data Scientist',
      title: 'Handling Missing Values in a Dataset',
      question:
        'You receive a customer dataset for a project, and you notice 20% of the "Age" and "Income" cells are blank. What simple steps do you take before training a model?',
      promptContext:
        'Checks basic data cleaning habits before modeling.',
      expectedKeyPoints: [
        'Inspect why values are missing rather than deleting blindly',
        'Fill missing numbers sensibly (e.g., median) or add a missing indicator',
        'Verify clean columns before fitting the model',
      ],
      modelAnswer: `First, I check whether the blanks happen randomly or only for a specific group of users. Next, instead of dropping 20% of my rows, I can fill missing numeric values with the column median and flag which rows were missing, then check how the cleaned dataset behaves before modeling.`,
    },
    {
      id: 'int_ai_case_1',
      specialization: 'AI & Data Science',
      type: 'Case-based',
      role: 'NLP / LLM Research Engineer',
      title: 'Choosing a Fast vs Heavy AI Model',
      question:
        'Your team is building a customer FAQ chatbot that answers simple questions like "Where is my order?" Do you need the biggest, most expensive AI model for every message, or how could you keep it fast and affordable?',
      promptContext:
        'Tests simple cost-vs-speed thinking for everyday AI apps.',
      expectedKeyPoints: [
        'Use a smaller, faster model for routine FAQ questions',
        'Cache common answers so they return almost instantly',
        'Save larger models only for complex multi-step questions',
      ],
      modelAnswer: `Most FAQ questions are short and repetitive, so a lightweight, fast model can answer them accurately in under a second at a fraction of the cost. I would also store cached answers for the top 20 frequent questions and only send rare, complex disputes to a heavier model.`,
    },
  ],

  'Product Management': [
    {
      id: 'int_pm_tech_1',
      specialization: 'Product Management',
      type: 'Technical',
      role: 'Technical Product Manager',
      title: 'Writing Clear Feature Requirements',
      question:
        'When you ask engineers to build a new "Save to Favorites" button on a shopping app, what 3 basic details should you include so they can build it smoothly?',
      promptContext:
        'Checks clear product thinking and collaboration with developers.',
      expectedKeyPoints: [
        'Who the feature is for and why it helps them (user goal)',
        'What should happen on tap and edge cases (e.g., logged out user, empty list)',
        'How success will be measured after launch',
      ],
      modelAnswer: `First, I explain the user goal—letting shoppers bookmark items to revisit later. Second, I list exact behavior and edge cases, such as prompting logged-out users to sign in and showing a friendly message when their favorites list is empty. Third, I define a simple success metric like how many users save an item and return to buy it.`,
    },
    {
      id: 'int_pm_hr_1',
      specialization: 'Product Management',
      type: 'HR',
      role: 'Associate Product Manager (APM)',
      title: 'Helping a Team Agree on Priorities',
      question:
        'Tell me about a group project where teammates disagreed on what to work on first. How did you help everyone decide?',
      promptContext:
        'Checks teamwork, listening, and practical decision-making.',
      expectedKeyPoints: [
        'Listens to every teammate’s point of view',
        'Focuses on user impact and available time rather than personal preference',
        'Gets everyone aligned on a simple next step',
      ],
      modelAnswer: `In a college app project, two teammates wanted to build extra profile themes while others wanted to fix slow login first. I asked everyone to list what mattered most for a new user trying the app on Day 1. Seeing that a broken login blocks everything else, the team quickly agreed to fix login first and save themes for later.`,
    },
    {
      id: 'int_pm_sit_1',
      specialization: 'Product Management',
      type: 'Situational',
      role: 'Growth Product Manager',
      title: 'Users Sign Up But Leave Right Away',
      question:
        'Imagine 500 people download your new study app, create an account, and then close the app without trying any feature. What are two easy ways to investigate why?',
      promptContext:
        'Checks simple product curiosity and user empathy.',
      expectedKeyPoints: [
        'Walk through the first-time experience yourself to spot confusion',
        'Check which screen people drop off on and ask 5 users for honest feedback',
        'Make the first step simpler and quicker',
      ],
      modelAnswer: `First, I would open the app as a brand-new user and check if the welcome screen asks too many questions before showing any value. Second, I would check basic analytics to see the exact screen where people exit and talk to 5 new users to learn what confused them.`,
    },
  ],

  'UI/UX & Product Design': [
    {
      id: 'int_ux_hr_1',
      specialization: 'UI/UX & Product Design',
      type: 'HR',
      role: 'Product Designer (UI/UX)',
      title: 'Accepting Feedback on Your Design',
      question:
        'Tell me about a time someone found a screen or design you made confusing. How did you handle it and improve the layout?',
      promptContext:
        'Probes user-first mindset without ego.',
      expectedKeyPoints: [
        'Listens openly to understand what confused the user',
        'Simplifies labels, buttons, or spacing instead of arguing',
        'Tests the updated screen to confirm it feels clearer',
      ],
      modelAnswer: `I once designed a booking card with small icons instead of text labels, and two test users were unsure which icon meant "Reschedule." Instead of defending the minimal look, I added clear short text labels beside the icons and checked again—users immediately found the right button on their first try.`,
    },
    {
      id: 'int_ux_sit_1',
      specialization: 'UI/UX & Product Design',
      type: 'Situational',
      role: 'Design Systems Specialist',
      title: 'Making Text Easy to Read on Mobile',
      question:
        'If a teammate designs light-gray text on a white card that looks stylish but is hard to read on a phone outside, how would you suggest fixing it?',
      promptContext:
        'Tests basic visual hierarchy and accessibility empathy.',
      expectedKeyPoints: [
        'Explains that readability and contrast come before decoration',
        'Suggests darker text color or larger font size while keeping the clean look',
        'Mentions quick contrast check tools',
      ],
      modelAnswer: `I would gently test it together on a phone screen and show how faint gray blends into white in bright light. Keeping the exact same clean layout, simply darkening the text to slate-gray or increasing font weight keeps the modern look while making it effortless to read for everyone.`,
    },
  ],

  'Management Consulting & Strategy': [
    {
      id: 'int_cons_tech_1',
      specialization: 'Management Consulting & Strategy',
      type: 'Technical',
      role: 'Corporate Strategy Analyst',
      title: 'Checking Why a Business Profit Dropped',
      question:
        'A local restaurant chain had the same number of customers as last year, yet its profit went down. What 3 simple buckets would you look at to find out why?',
      promptContext:
        'Tests basic Revenue minus Costs thinking in a clear way.',
      expectedKeyPoints: [
        'Check if customers spent less per visit (pricing or discounts)',
        'Check ingredient and supply costs (COGS)',
        'Check fixed expenses like rent, electricity, and staff wages',
      ],
      modelAnswer: `Since customer count stayed flat, profit fell because either each customer spent less or costs rose. I would check three simple buckets: average bill size (are people ordering cheaper items or using coupons?), food ingredient costs, and fixed costs like rent, utilities, and staff overtime.`,
    },
    {
      id: 'int_cons_hr_1',
      specialization: 'Management Consulting & Strategy',
      type: 'HR',
      role: 'Management Consultant / Associate',
      title: 'Organizing Messy Information Clearly',
      question:
        'Tell me about a time you had to research a brand-new topic with lots of scattered facts and summarize it clearly for others.',
      promptContext:
        'Checks structured thinking and clear communication.',
      expectedKeyPoints: [
        'Groups messy facts into 3 simple themes',
        'States the main conclusion first before sharing details',
        'Uses clear visuals or short bullet points',
      ],
      modelAnswer: `When preparing a college case presentation on renewable energy, our team had dozens of articles. I sorted all notes into three simple buckets—cost, reliability, and regulations—and put our main recommendation on the very first slide so anyone could grasp the takeaway in 30 seconds.`,
    },
  ],

  Finance: [
    {
      id: 'int_fin_sit_1',
      specialization: 'Finance',
      type: 'Situational',
      role: 'Financial Analyst (FP&A)',
      title: 'Spotting a Mistake Before Sending a Report',
      question:
        'Ten minutes before sending a monthly expense report to your manager, you notice one Excel formula added a column twice. What do you do?',
      promptContext:
        'Checks honesty, quick verification, and care with numbers.',
      expectedKeyPoints: [
        'Fix the formula right away and double-check the total',
        'Inform the manager clearly if an earlier draft was already shared',
        'Never send numbers you know are wrong',
      ],
      modelAnswer: `Accuracy in finance always comes first. I would fix the Excel formula immediately, verify that the rest of the sheet sums cleanly, and let my manager know right away if they need an extra five minutes—or share a brief note explaining the corrected total if an earlier draft went out.`,
    },
  ],

  Marketing: [
    {
      id: 'int_mkt_hr_1',
      specialization: 'Marketing',
      type: 'HR',
      role: 'Brand Manager',
      title: 'A Campaign or Ad You Admire',
      question:
        'Tell me about a brand ad or social media campaign you really liked recently. Who was it targeting, and why did it catch your attention?',
      promptContext:
        'Checks marketing curiosity, audience awareness, and storytelling.',
      expectedKeyPoints: [
        'Names a clear brand and the audience it was speaking to',
        'Explains the main message or emotional hook simply',
        'Connects why it makes people remember or try the product',
      ],
      modelAnswer: `I liked a short student-focused campaign by a laptop brand showing real hostel and café study moments instead of listing processor specs. It spoke directly to college students worried about battery life, using humor and relatable visuals so viewers immediately remembered the benefit.`,
    },
    {
      id: 'int_mkt_sit_1',
      specialization: 'Marketing',
      type: 'Situational',
      role: 'Product Marketing Associate',
      title: 'Improving a Low-Click Promotional Post',
      question:
        'You post an online ad for a new student backpack, and lots of people see it, but very few click on it. What 2 easy changes would you test next?',
      promptContext:
        'Tests basic marketing intuition around headline, image, and call-to-action.',
      expectedKeyPoints: [
        'Test a clearer, catchier headline focused on a real student benefit (e.g., waterproof laptop sleeve)',
        'Swap the photo or short video so it stands out in the feed',
        'Make the Call-to-Action button clear and direct',
      ],
      modelAnswer: `If people see the ad but do not click, the message or visual is not grabbing interest. First, I would replace a plain product photo with a quick 10-second clip showing a laptop fitting safely inside on a rainy day. Second, I would rewrite the headline to highlight the benefit and use a clear "Shop Student Offer" button.`,
    },
  ],

  'Human Resources (HR)': [
    {
      id: 'int_hr_hr_1',
      specialization: 'Human Resources (HR)',
      type: 'HR',
      role: 'HR Business Partner (HRBP)',
      title: 'Keeping Employee Matters Confidential',
      question:
        'If a coworker asks you in confidence about another teammate’s salary or personal issue, how would you respond politely while protecting privacy?',
      promptContext:
        'Checks trustworthiness, empathy, and professional boundaries.',
      expectedKeyPoints: [
        'Protects confidential HR information consistently',
        'Responds politely without gossip or awkwardness',
        'Redirects the coworker to helpful general policies if appropriate',
      ],
      modelAnswer: `Trust is the foundation of HR. I would reply politely and warmly—for example, letting them know I keep all individual employee details private, while offering to help with any general policy or personal question they have for themselves.`,
    },
    {
      id: 'int_hr_case_1',
      specialization: 'Human Resources (HR)',
      type: 'Case-based',
      role: 'HR Analytics & Compensation Lead',
      title: 'Why New Hires Leave in the First 6 Months',
      question:
        'Suppose several new hires at a company leave within their first 6 months. What are 3 friendly, practical questions you would ask or check to find out why?',
      promptContext:
        'Tests simple people-first problem solving and retention basics.',
      expectedKeyPoints: [
        'Did the actual daily work match the job description?',
        'Did they receive good onboarding training and manager support?',
        'Was workload, team culture, or pay fair compared to expectations?',
      ],
      modelAnswer: `When people leave early, it usually comes down to unclear expectations or lack of support. I would check three things through quick 30-day check-ins and exit chats: whether the daily role matched what was promised in interviews, whether their manager gave clear guidance, and whether they had the training needed to feel confident.`,
    },
  ],

  'Business Analytics': [
    {
      id: 'int_ba_hr_1',
      specialization: 'Business Analytics',
      type: 'HR',
      role: 'SQL & Power BI Developer',
      title: 'Presenting Numbers Clearly to Non-Analysts',
      question:
        'How do you make sure a busy manager understands your Excel or Power BI report in under a minute without getting lost in tables?',
      promptContext:
        'Checks visual storytelling and practical business focus.',
      expectedKeyPoints: [
        'Start with the 1-sentence key finding at the top',
        'Use clean, simple charts (bar or line) instead of crowded tables',
        'Highlight what action or decision the numbers suggest',
      ],
      modelAnswer: `I always lead with a one-line headline summarizing the main takeaway at the top of the report. Then I show 3 or 4 clear KPI cards and a simple bar or trend chart with clear labels, keeping detailed rows in an optional drill-down tab so busy managers immediately see what needs action.`,
    },
    {
      id: 'int_ba_sit_1',
      specialization: 'Business Analytics',
      type: 'Situational',
      role: 'Quantitative Risk Analyst',
      title: 'Two Reports Show Different Sales Totals',
      question:
        'Right before a weekly team meeting, you see that your sales spreadsheet shows $50,000 while a colleague’s dashboard shows $54,000 for the same week. What do you check first?',
      promptContext:
        'Tests calm data troubleshooting basics.',
      expectedKeyPoints: [
        'Check date ranges and timezones used by both reports',
        'Check if one report includes cancelled/refunded orders or taxes and the other does not',
        'Agree on one shared rule so both match going forward',
      ],
      modelAnswer: `Usually two reports differ because of small filter differences, not major errors. I would compare three quick things with my colleague: did we use the exact same start and end dates, did one file include tax or shipping, and did one exclude cancelled orders? Once we spot the filter mismatch, we align on one standard rule.`,
    },
  ],

  'Agri-Business Management': [
    {
      id: 'int_agri_hr_1',
      specialization: 'Agri-Business Management',
      type: 'HR',
      role: 'Rural Marketing Manager',
      title: 'Earning Trust With Farmers & Rural Dealers',
      question:
        'Why are you interested in Agri-Business, and what helps build genuine trust when talking with farmers or local mandi traders?',
      promptContext:
        'Checks respect, field awareness, and practical communication.',
      expectedKeyPoints: [
        'Respects farmers’ practical knowledge and seasonal income risks',
        'Values honest weighing, fair pricing, and live demonstrations over big promises',
        'Shows enthusiasm for connecting farms to modern markets',
      ],
      modelAnswer: `Agri-business directly impacts everyday food supply and rural livelihoods. Farmers rely on every harvest for their family income, so trust comes from honesty and proof—listening carefully, showing real field results on local demo plots, weighing transparently, and paying on time.`,
    },
    {
      id: 'int_agri_sit_1',
      specialization: 'Agri-Business Management',
      type: 'Situational',
      role: 'Commodity Trading Analyst',
      title: 'Rain Delays Harvest Collection',
      question:
        'Heavy unseasonal rain hits one farming district right before your company’s scheduled produce pickup. What simple steps do you take first?',
      promptContext:
        'Tests calm planning and farmer communication.',
      expectedKeyPoints: [
        'Check quality/moisture condition and inform the warehouse team',
        'Source part of the order from nearby unaffected villages',
        'Keep farmers updated clearly on adjusted pickup timings',
      ],
      modelAnswer: `First, I would contact local field coordinators to check crop safety and notify farmers promptly about safe storage or adjusted pickup slots. At the same time, I would check if nearby unaffected clusters can cover part of the weekly supply so our retail buyers do not face empty shelves.`,
    },
    {
      id: 'int_agri_case_1',
      specialization: 'Agri-Business Management',
      type: 'Case-based',
      role: 'Agri-Finance & Credit Officer',
      title: 'Helping Small Farmers Try a New Seed Safely',
      question:
        'Smallholder farmers are nervous about spending money on a new high-yield seed because they worry about upfront cost. What are two simple ways an agri-company can make it easier to try?',
      promptContext:
        'Tests basic 4A rural marketing intuition (Affordability, Awareness).',
      expectedKeyPoints: [
        'Offer smaller trial packs so upfront cost is low',
        'Run a free side-by-side demonstration plot in the village so they see real growth first',
        'Explain instructions simply in the local language',
      ],
      modelAnswer: `Offering smaller, affordable trial packs lets a farmer test the new seed on a small patch without risking their whole budget. Pairing that with a visible demonstration plot in the village and simple local-language instructions builds real confidence before the next sowing season.`,
    },
  ],

  'Healthcare Management': [
    {
      id: 'int_health_hr_1',
      specialization: 'Healthcare Management',
      type: 'HR',
      role: 'Healthcare Quality & NABH Manager',
      title: 'Supporting Busy Doctors & Nurses With New Checklists',
      question:
        'Doctors and nurses have very busy shifts and sometimes dislike extra paperwork. How would you introduce a new patient safety checklist so they actually find it helpful?',
      promptContext:
        'Checks empathy for clinical staff and practical teamwork.',
      expectedKeyPoints: [
        'Keep the checklist short and focused on patient safety, not extra bureaucracy',
        'Ask a nurse or doctor for feedback while designing it',
        'Show how it saves time or prevents avoidable mistakes',
      ],
      modelAnswer: `Clinical staff care deeply about patients and only push back against slow paperwork. I would co-design a quick 30-second checklist with a lead nurse so it fits naturally into existing handoffs, remove duplicate fields, and share positive safety results so the team sees its real value.`,
    },
    {
      id: 'int_health_sit_1',
      specialization: 'Healthcare Management',
      type: 'Situational',
      role: 'Health Insurance & TPA Specialist',
      title: 'Helping a Waiting Family During Hospital Discharge',
      question:
        'A patient’s family is anxious at the billing counter because insurance approval is taking longer than expected. How do you handle the conversation and speed things up?',
      promptContext:
        'Checks calm empathy, clear updates, and teamwork.',
      expectedKeyPoints: [
        'Listen kindly, apologize for the wait, and give an honest time update',
        'Check directly with the insurance desk on which document is pending',
        'Offer a comfortable waiting area while the team clears the query',
      ],
      modelAnswer: `First, I would greet the family warmly, acknowledge how stressful hospital waits feel, and invite them to sit comfortably. Next, I would check directly with the insurance desk to see if a single doctor signature or summary is missing, resolve it right away, and keep the family updated every 20 minutes until complete.`,
    },
    {
      id: 'int_health_case_1',
      specialization: 'Healthcare Management',
      type: 'Case-based',
      role: 'Healthcare Strategy Consultant',
      title: 'Reducing Long Clinic Wait Times',
      question:
        'Patients at an outpatient clinic wait 50 minutes past their appointment time on busy mornings. What are two easy operational ideas to reduce waiting time?',
      promptContext:
        'Checks simple clinic scheduling and patient flow logic.',
      expectedKeyPoints: [
        'Stagger appointment slots evenly and group quick follow-ups separately from new visits',
        'Collect basic vitals and registration info digitally before seeing the doctor',
        'Send SMS updates if a doctor is running late',
      ],
      modelAnswer: `Morning delays often happen when new patients and quick follow-ups are booked at the same pace, or when registration slows everyone down. Separating quick follow-up slots, completing basic vitals and digital check-in beforehand, and sending honest SMS delay updates keep waiting rooms calm and wait times shorter.`,
    },
  ],

  'Supply Chain Management': [
    {
      id: 'int_scm_hr_1',
      specialization: 'Supply Chain Management',
      type: 'HR',
      role: 'Strategic Sourcing & Procurement Specialist',
      title: 'Choosing Between Cheapest Price vs Reliable Delivery',
      question:
        'Suppose Supplier A is slightly cheaper, while Supplier B costs 5% more but always delivers on time with zero damaged goods. Which one would you pick for an important product, and why?',
      promptContext:
        'Tests basic understanding of reliability and total value beyond sticker price.',
      expectedKeyPoints: [
        'Explains that late or damaged deliveries cost money through delays and lost sales',
        'Recognizes Supplier B often gives better total value for critical items',
        'Mentions keeping good supplier relationships',
      ],
      modelAnswer: `For an important product, I would choose Supplier B. Saving 5% upfront means nothing if late shipments cause empty shelves or defective items need costly returns. Paying slightly more for reliable, on-time quality protects customer trust and lowers hidden headache costs.`,
    },
    {
      id: 'int_scm_sit_1',
      specialization: 'Supply Chain Management',
      type: 'Situational',
      role: 'Logistics & Distribution Coordinator',
      title: 'Handling a 3-Day Delivery Delay',
      question:
        'A supplier calls to say your shipment of popular winter jackets will arrive 3 days late. What steps do you take right away?',
      promptContext:
        'Tests calm communication and basic backup planning.',
      expectedKeyPoints: [
        'Check how much stock is currently left in the warehouse or stores',
        'See if stock can be shifted between stores or sent faster for top locations',
        'Update the store and sales teams early so there are no surprises',
      ],
      modelAnswer: `First, I would check our current warehouse stock to see which stores will run out during those 3 days. Next, I would inform the retail and sales teams immediately and check if we can transfer extra jackets from slower stores to high-demand locations until the new truck arrives.`,
    },
  ],

  'Operations Management': [
    {
      id: 'int_ops_hr_1',
      specialization: 'Operations Management',
      type: 'HR',
      role: 'Continuous Improvement (Kaizen) Lead',
      title: 'Listening to Frontline Workers for Ideas',
      question:
        'Why is it helpful for an Operations Manager to spend time on the warehouse or shop floor talking directly with workers instead of only reading spreadsheets?',
      promptContext:
        'Checks respect for frontline staff and practical problem solving.',
      expectedKeyPoints: [
        'Frontline workers spot daily delays, missing tools, and awkward steps right away',
        'Listening builds trust so staff actually share helpful ideas',
        'Numbers tell you what happened, while floor visits show you why',
      ],
      modelAnswer: `Spreadsheets show that a shift fell behind, but only walking the floor shows you why—like workers walking across the room just to grab a tape dispenser. Talking directly with frontline staff reveals quick, practical fixes and builds mutual trust so the team feels proud to improve the process together.`,
    },
    {
      id: 'int_ops_sit_1',
      specialization: 'Operations Management',
      type: 'Situational',
      role: 'Capacity Planning & Resource Manager',
      title: 'Balancing a Busy Packing Shift',
      question:
        'Today’s online orders jumped 30% higher than normal, and packages are piling up at the labeling table while the picking table is caught up. What simple step do you take?',
      promptContext:
        'Tests basic bottleneck spotting and teamwork.',
      expectedKeyPoints: [
        'Spot that the labeling table is the current bottleneck',
        'Temporarily move one or two staff from picking to help label orders',
        'Prioritize urgent/same-day shipments first',
      ],
      modelAnswer: `Since orders are piling up at labeling while picking is ahead, labeling is the bottleneck. I would temporarily shift one or two cross-trained teammates from picking over to labeling and ask everyone to clear express-delivery orders first so customer promises stay on time.`,
    },
  ],
};
