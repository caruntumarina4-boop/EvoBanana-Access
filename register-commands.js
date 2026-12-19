import 'dotenv/config';
import { REST, Routes, SlashCommandBuilder } from 'discord.js';
const required = ['DISCORD_TOKEN','DISCORD_CLIENT_ID','DISCORD_GUILD_ID'];
for (const k of required) if (!process.env[k]) throw new Error(`Missing ${k} in .env`);
const commands = [
  new SlashCommandBuilder().setName('issuekey').setDescription('Create a one-use EvoBanana access key (staff only)')
    .addIntegerOption(o => o.setName('days').setDescription('Access duration in days').setRequired(true).setMinValue(1).setMaxValue(3650)),
  new SlashCommandBuilder().setName('revoke').setDescription('Revoke a license by its key (staff only)')
    .addStringOption(o => o.setName('key').setDescription('EvoBanana key').setRequired(true))
].map(x => x.toJSON());
const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
await rest.put(Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, process.env.DISCORD_GUILD_ID), { body: commands });
console.log('EvoBanana commands registered.');
