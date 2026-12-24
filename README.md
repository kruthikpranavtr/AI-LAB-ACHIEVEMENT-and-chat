# AI Club & AI Lab Web Portal
### Sri Shakthi Institute of Engineering and Technology - AI Lab Student Chapter

An interactive, futuristic web portal for the college AI Lab and Student Chapter, featuring a comprehensive Home landing page, dedicated Achievements Hall of Fame, and an interactive neural AI Assistant chatbot.

---

## 🌐 Live Website Links
- 🏠 **Home Landing Page**: [https://kruthikpranavtr.github.io/AI-LAB-ACHIEVEMENT-and-chat/](https://kruthikpranavtr.github.io/AI-LAB-ACHIEVEMENT-and-chat/)
- 🏆 **Achievements Portal**: [https://kruthikpranavtr.github.io/AI-LAB-ACHIEVEMENT-and-chat/achievement.html](https://kruthikpranavtr.github.io/AI-LAB-ACHIEVEMENT-and-chat/achievement.html)
- 🤖 **AI Assistant Chat**: [https://kruthikpranavtr.github.io/AI-LAB-ACHIEVEMENT-and-chat/chat.html](https://kruthikpranavtr.github.io/AI-LAB-ACHIEVEMENT-and-chat/chat.html)

---

## 🌟 Portal Pages

### 1. Home Page (`index.html` & `home.html`)
- **Cyberpunk / AI Dark & Light Theme**: Deep space navy theme `#060913` with neon cyan `#00f2fe` & electric blue accents, plus light mode toggle.
- **Full Navigation**: Direct links to Home, Project, Achievements, Visitors, Chat, More dropdown (Hackathons, Workshops, Collaborations, Events, Team, Contact), and `→] Login`.
- **Interactive AI Core Visual**: 3D parallax mouse tilt, rotating neural rings, and glowing core nodes.
- **Interactive Background**: HTML5 canvas neural particle mesh that responds to mouse hover.
- **Animated Statistics**: Counter animations triggered by `IntersectionObserver`.
- **Comprehensive Previews**: What We Do, Featured Projects, Achievements Preview, Events, Facilities, Collaborations Flow, Distinguished Visitors, Why Join, and Contact Inquiry.

### 2. Achievements & Hall of Fame (`achievement.html`)
- **Featured Achievements Carousel**: Interactive spotlight carousel with autoplay, touch swipe, and keyboard controls.
- **Milestones Timeline**: Interactive vertical chronological roadmap of victories and breakthroughs.
- **Dynamic Filtering & Real-Time Search**: Filter by Category (Hackathon, Competition, Collaboration, Certificate) and Year (2026, 2025, 2024), plus live keyword search.
- **Case Study Modal**: Comprehensive achievement detail modal with verified proof links and clipboard sharing.

### 3. AI Lab Assistant (`chat.html`)
- **Dedicated Chat Application**: Standalone conversational AI interface built with zero backend dependencies.
- **Club assistant**: answers only from the lists in `assets/`, the same ones that the pages show.
- **Streaming Response Simulation**: Typewriter streaming with stop generation capability.
- **Conversation Management**: Multi-chat support with conversation creation, history sidebar, search, and local persistence.

---

### 4. Manage (`admin.html`)
Adds, changes and deletes achievements, projects, visitors, events, team members and partners.
- **Without the server** (GitHub Pages): edit the list, press *Download*, then upload the file to the `assets` folder on GitHub. The website shows it after about a minute.
- **With the server**: sign in with the admin account on `login.html`. Changes are online at once, and *Messages* shows what visitors wrote in the contact form.

The lists live in `assets/achievements.json`, `projects.json`, `visitors.json`, `events.json`, `team.json` and `collaborations.json`. While `projects.json` is empty, the site shows `project-ideas.json` and calls them ideas.

---

## 📁 Project Structure

```text
├── index.html          # Official primary Home Page entry point
├── home.html           # Home Page alias
├── achievement.html    # Core achievements, hall of fame, filters, and timeline
├── chat.html           # Standalone AI Lab Assistant chatbot
├── admin.html          # Manage the lists
├── login.html          # Member and admin accounts (needs the server)
├── server/             # Express and MongoDB server
├── tests/              # Browser tests
├── assets/
│   ├── ai-lab-logo.png # High-resolution official circular AI LAB emblem
│   └── ...             # Supporting imagery & media
└── README.md           # Project documentation
```

---

## 🚀 Getting Started

Run `python -m http.server 5500` in this folder and open http://localhost:5500. No build step is needed.

With accounts, contact messages and the database: copy `server/.env.example` to `server/.env`, start MongoDB, then `cd server && npm install && npm start` and open http://localhost:5000.

Tests: `cd server && npm test`, and `python tests/browser_flows.py` (needs `pip install playwright` and Chrome).

## Put it online

[Deploy to Render](https://render.com/deploy?repo=https://github.com/kruthikpranavtr/ai-lab-achievement-and-chat) reads `render.yaml` and starts the site with its server. Render asks for `MONGODB_URI` (MongoDB Atlas), `ADMIN_EMAIL` and `ADMIN_DEFAULT_PASSWORD`.
The free plan sleeps after 15 minutes without visitors, so the first page can take about a minute.
