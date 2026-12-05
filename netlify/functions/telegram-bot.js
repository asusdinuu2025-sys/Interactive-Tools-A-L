const { timingSafeEqual } = require("node:crypto");

const site = "https://studylablk.netlify.app/";
const links = {
  site: { text: "Open StudyLab", url: site },
  simulations: { text: "Practical Simulations", url: new URL("#practical-simulations", site).href },
  papers: { text: "Exam Hub", url: new URL("exam-hub.html", site).href },
  lessons: { text: "Lesson Packs", url: new URL("lesson-packs.html", site).href },
  tools: { text: "Study Tools", url: new URL("study-tools.html", site).href },
  room: { text: "Study Room", url: new URL("study-room.html", site).href },
};

const extraLinks = {
  app: ["Install StudyLab on Android", "STUDYLAB_TELEGRAM_ANDROID_URL", new URL("install", site).href],
  contact: ["Contact Admin", "STUDYLAB_TELEGRAM_CONTACT_URL", "https://t.me/dinusha_official"],
  announcements: ["Join Telegram Channel", "STUDYLAB_TELEGRAM_CHANNEL_URL", "https://t.me/studylablk"],
};

function configuredLinks() {
  const result = { ...links };
  for (const [command, [text, variable, defaultUrl]] of Object.entries(extraLinks)) {
    const value = process.env[variable]?.trim() || defaultUrl;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && !url.username && !url.password) {
        result[command] = { text, url: url.href };
      }
    } catch {
      // A missing or invalid destination should not block the main menu.
    }
  }
  return result;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: { Allow: "POST" } };
  }

  const secret = process.env.STUDYLAB_TELEGRAM_WEBHOOK_SECRET;
  if (!secret) return { statusCode: 503 };

  const expected = Buffer.from(secret);
  const supplied = Buffer.from(event.headers?.["x-telegram-bot-api-secret-token"] || "");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return { statusCode: 403 };
  }

  let update;
  try {
    update = JSON.parse(event.body);
  } catch {
    return { statusCode: 400 };
  }

  const message = update?.message;
  if (message?.chat?.type !== "private" || !Number.isSafeInteger(message.chat.id) ||
      typeof message.text !== "string") {
    return { statusCode: 200 };
  }

  const command = message.text.match(/^\/([a-z]+)(?:@[a-z\d_]+)?(?:\s|$)/i)?.[1].toLowerCase();
  const destinations = configuredLinks();
  const link = Object.hasOwn(destinations, command) ? destinations[command] : undefined;
  const mainRow = [destinations.site, destinations.app].filter(Boolean);
  const simulationRow = [destinations.simulations];
  const contactRow = [destinations.contact, destinations.announcements].filter(Boolean);
  const menu = [
    mainRow,
    simulationRow,
    [destinations.papers, destinations.lessons],
    [destinations.tools, destinations.room],
  ];
  if (contactRow.length) menu.push(contactRow);

  const help = "Choose an option below, or open Menu to see all commands.";
  const text = command === "start"
    ? "Welcome to StudyLab! Find study resources for Sri Lankan G.C.E. A/L students.\n\n" + help
    : link ? "Use the button below." : help;

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      method: "sendMessage",
      chat_id: message.chat.id,
      text,
      reply_markup: { inline_keyboard: link ? [[link]] : menu },
    }),
  };
};
