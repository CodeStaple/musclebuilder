This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Voice coach (conversational 3D)

The AI coach drawer has a "Talk to coach" mode: a 3D avatar that listens (Groq
Whisper STT), replies out loud (Groq PlayAI TTS), and lip-syncs via true-viseme
forced alignment. Both push-to-talk and hands-free (with barge-in) are supported.

- Requires `GROQ_API_KEY` on the API, and the PlayAI TTS model terms accepted
  once at https://console.groq.com/playground?model=playai-tts.
- The rigged avatar GLB must expose Oculus viseme (`viseme_*`) or ARKit-52
  blendshape morph targets. Fetch one with:

  ```bash
  make coach.fetch COACH_AVATAR_URL="https://models.readyplayer.me/<id>.glb?morphTargets=ARKit,Oculus%20Visemes"
  ```

  Without an avatar (or override `NEXT_PUBLIC_COACH_AVATAR_URL`), the coach falls
  back to a procedural audio-reactive head. Mic capture needs HTTPS or localhost.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
