# FocusFlow - Task Management for ADHD

FocusFlow is a browser-based task management application designed specifically for people with ADHD, combining to-do list functionality with ambient audio to enhance focus and productivity.

## Features....

- **Task Management**: Create, edit, and delete tasks with custom time durations
- **Focus Timer**: Start a countdown timer for each task with pause/resume functionality
- **Ambient Audio**: 10 preloaded background soundscapes to help maintain focus
- **Task Completion**: Celebration animations upon task completion
- **Statistics**: View your productivity stats and task history
- **Local Storage**: All data is stored locally in your browser
- **Sign In / Sync**: Optional account to sync tasks across devices (Neon Auth + Data API)
- **Responsive Design**: Works on desktop and mobile devices

## How to Use

1. **Add Tasks**: Enter task name and duration in the create task form
2. **Select Background Sound**: Choose from 10 different ambient sounds
3. **Start Task**: Click on a task to make it active, then press the Start button
4. **Complete Tasks**: When a task timer completes, choose to:
   - Start the next scheduled task
   - Take a break (with optional timer)
   - End the session

## Installation

Hosted on Cloudflare Workers: https://dailydopamine.nikhilgohil11.workers.dev

### Running Locally

1. Clone or download this repository
2. `npm install`
3. Copy `config.sample.js` to `config.js` and set `NEON_AUTH_BASE_URL` + `NEON_DATA_API_URL` from Neon (`neonctl env pull` / Console)
4. Apply [`neon-schema.sql`](neon-schema.sql) in the Neon SQL Editor (creates `task_state` with RLS)
5. Add trusted Auth domains in Neon (`http://localhost:8787`, production origin)
6. `npm run dev` — builds the Neon client bundle and previews with Wrangler
7. Or open `index.html` directly in a browser (still needs `config.js` + `auth-client.js`)

### Deploy

```bash
npm run deploy
```

## Audio Credits

The application includes various ambient audio tracks:

- Rain
- Birds
- Water
- Wind
- White Noise
- Thunder
- Bonfire
- Gong
- Cafe Chatter
- Alpha Waves

## Technical Details

- Built with HTML5, CSS3, and JavaScript
- [Audio & Media (Local Music, YouTube) – Technical Overview](docs/AUDIO-AND-MEDIA.md)
- Uses LocalStorage API for data persistence
- Optional Neon Managed Auth + Data API for cloud sync (`task_state`)
- HTML5 Audio API for sound management
- Deployed as Cloudflare Workers static assets (Wrangler)

## Designed For

- Knowledge workers seeking to improve focus
- Students managing study sessions
- Anyone utilizing time management techniques
- Individuals who benefit from ambient sound while working
- People with ADHD who want to finish tasks one at a time without distraction

## Browser Support

Compatible with all modern browsers, including Chrome, Firefox, Safari, and Edge.
