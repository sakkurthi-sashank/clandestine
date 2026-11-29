import { Template, defaultBuildLogger } from "e2b";

const name = process.env.E2B_TEMPLATE ?? "clandestine-agent";

const template = Template()
  .fromBaseImage()
  .npmInstall(["@anthropic-ai/claude-code", "@openai/codex"], { g: true });

const build = await Template.build(template, name, {
  cpuCount: 2,
  memoryMB: 4096,
  onBuildLogs: defaultBuildLogger(),
});

console.log(`Built the ${build.name} sandbox template.`);
