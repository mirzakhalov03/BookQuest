/** A short set that fits this chat; the phone's own keyboard has the rest. */
export const EMOJI_GROUPS = [
  { id: 'faces', emojis: '😊 😄 😁 😂 🤣 🥹 😍 🥰 😇 🤩 😎 🤓 🤔 😌 😅 🙃 😉 😋 🤗 😃 😮 😢 😭 😴'.split(' ') },
  { id: 'gestures', emojis: '🤲 🙏 👏 👍 👎 👌 🤝 💪 🙌 ✌️ 👋 ☝️ ✍️ 🫶 🤞 👀'.split(' ') },
  { id: 'celebration', emojis: '❤️ 🧡 💛 💚 💙 🤍 🔥 ✨ ⭐ 🌟 🎉 🎊 🏆 🥇 🥈 🥉 🎁 🎯 🚀 💯 ✅ ❗ ❓ 💡'.split(' ') },
  { id: 'books', emojis: '📖 📚 📕 📗 📘 🔖 📝 🎓 🕌 🕋 📿 🌙 ☀️ 🌹 🌷 🌿 🍃 ☕ 🍵 🕊️ 🌍 ⏰ 🦉 🐱'.split(' ') }
] as const;
