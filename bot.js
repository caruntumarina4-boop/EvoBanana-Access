import 'dotenv/config';
import { Client, GatewayIntentBits, PermissionsBitField } from 'discord.js';
const { DISCORD_TOKEN, WORKER_URL, ADMIN_API_SECRET } = process.env;
if (!DISCORD_TOKEN || !WORKER_URL || !ADMIN_API_SECRET) throw new Error('Set DISCORD_TOKEN, WORKER_URL and ADMIN_API_SECRET in .env');
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
async function adminFetch(path, payload) {
  const res = await fetch(new URL(path, WORKER_URL), { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-secret': ADMIN_API_SECRET }, body: JSON.stringify(payload) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP_${res.status}`);
  return data;
}
client.once('ready', () => console.log(`EvoBanana bot online as ${client.user.tag}`));
client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({ content: 'Only server administrators can use this command.', ephemeral: true }); return;
  }
  try {
    if (interaction.commandName === 'issuekey') {
      await interaction.deferReply({ ephemeral: true });
      const days = interaction.options.getInteger('days', true);
      const data = await adminFetch('/api/admin/keys', { days });
      await interaction.editReply(`**EvoBanana key created**\n\`${data.key}\`\nDuration: **${data.days} days**\nThis key can be activated only once. Give it privately to the verified member.`);
    } else if (interaction.commandName === 'revoke') {
      await interaction.deferReply({ ephemeral: true });
      const key = interaction.options.getString('key', true);
      await adminFetch('/api/admin/revoke', { key });
      await interaction.editReply('License revoked. The client will be blocked at its next server check.');
    }
  } catch (e) {
    const message = `Could not complete request: ${String(e.message).slice(0, 180)}`;
    if (interaction.deferred || interaction.replied) await interaction.editReply(message).catch(() => {});
    else await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
  }
});
client.login(DISCORD_TOKEN);
