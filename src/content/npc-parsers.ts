import type {
  Area, CharacterContent, Critter, NpcAmbientRule, NpcBanterPair, NpcDialogueTurn,
  NpcPartyBanter, NpcProfile, NpcProfilesContent, NpcToolEvent, PartyContent,
} from "../core";
import {
  isNpcChatterTone, isNpcEmote, isNpcPersonality, isNpcToolEventTone, isNpcToolTrigger,
  knownCalmNames, npcScheduleErrors, parseNpcCondition, parseNpcStroll,
} from "./npc-schedule-parsers";
import { field, record, strings } from "./parsers";

export { npcScheduleErrors, parseNpcStroll };

export function parseNpcProfiles(
  raw: unknown,
  characters: Record<string, CharacterContent>,
  areas: Record<string, Area>,
  critters: Record<string, Critter>,
  party: Record<string, PartyContent>,
  storyVariable: (name: string) => unknown,
  file = "content/npc-profiles.json",
): NpcProfilesContent {
  field(record(raw) && Array.isArray(raw.profiles) && Array.isArray(raw.banter),
    file, "profiles/banter");
  const calms = knownCalmNames(areas, critters);
  const seenProfiles = new Set<string>();
  const profiles: NpcProfile[] = raw.profiles.map((entry, index): NpcProfile => {
    const label = `profiles[${index}]`;
    field(record(entry), file, label);
    const id = entry.id;
    field(typeof id === "string" && id.length > 0 && id !== "bus-stop" &&
      characters[id] !== undefined && !seenProfiles.has(id), file, `${label}.id (${String(id)})`);
    seenProfiles.add(id);
    const name = entry.name;
    field(typeof name === "string" && name.trim().length > 0, file, `${label}.name`);
    const adult = entry.adult;
    field(typeof adult === "boolean", file, `${label}.adult`);
    const personality = entry.personality;
    field(isNpcPersonality(personality), file, `${label}.personality`);
    const greetRange = entry.greetRange;
    field(typeof greetRange === "number" && Number.isFinite(greetRange) && greetRange > 0,
      file, `${label}.greetRange`);
    const lookAroundTicks = entry.lookAroundTicks;
    field(typeof lookAroundTicks === "number" && Number.isInteger(lookAroundTicks) &&
      lookAroundTicks > 0, file, `${label}.lookAroundTicks`);
    const favoriteParty = entry.favoriteParty;
    field(strings(favoriteParty), file, `${label}.favoriteParty`);
    for (const memberId of favoriteParty)
      field(party[memberId] !== undefined, file, `${label}.favoriteParty (${memberId})`);
    const rawRules = entry.rules;
    field(Array.isArray(rawRules), file, `${label}.rules`);
    const seenRules = new Set<string>();
    const rules: NpcAmbientRule[] = rawRules.map((rawRule, ruleIndex): NpcAmbientRule => {
      const ruleLabel = `${label}.rules[${ruleIndex}]`;
      field(record(rawRule), file, ruleLabel);
      const ruleId = rawRule.id;
      field(typeof ruleId === "string" && ruleId.trim().length > 0 && !seenRules.has(ruleId),
        file, `${ruleLabel}.id`);
      seenRules.add(ruleId);
      const text = rawRule.text;
      field(typeof text === "string" && text.trim().length >= 1 && text.length <= 60,
        file, `${ruleLabel}.text`);
      const priority = rawRule.priority;
      field(typeof priority === "number" && Number.isFinite(priority),
        file, `${ruleLabel}.priority`);
      const emote = rawRule.emote;
      field(emote === undefined || isNpcEmote(emote), file, `${ruleLabel}.emote`);
      const when = parseNpcCondition(
        rawRule.when, file, `${ruleLabel}.when`, calms, party, storyVariable,
      );
      return {
        id: ruleId,
        text,
        priority,
        ...(emote === undefined ? {} : { emote }),
        ...(when === undefined ? {} : { when }),
      };
    });
    return {
      id,
      name,
      adult,
      personality,
      greetRange,
      lookAroundTicks,
      favoriteParty: [...favoriteParty],
      rules,
    };
  });
  const seenBanter = new Set<string>();
  const banter: NpcBanterPair[] = raw.banter.map((entry, index): NpcBanterPair => {
    const label = `banter[${index}]`;
    field(record(entry), file, label);
    const id = entry.id;
    field(typeof id === "string" && id.trim().length > 0 && !seenBanter.has(id),
      file, `${label}.id`);
    seenBanter.add(id);
    const areaId = entry.area;
    field(typeof areaId === "string" && areas[areaId] !== undefined, file, `${label}.area`);
    const area = areas[areaId];
    const speakers = entry.speakers;
    field(strings(speakers) && speakers.length === 2, file, `${label}.speakers`);
    const [first, second] = speakers;
    field(first !== undefined && second !== undefined && first !== second &&
      characters[first] !== undefined && characters[second] !== undefined &&
      area.npcs.some((npc) => npc.id === first) && area.npcs.some((npc) => npc.id === second),
    file, `${label}.speakers`);
    const lines = entry.lines;
    field(strings(lines) && lines.length === 2, file, `${label}.lines`);
    const [firstLine, secondLine] = lines;
    field(firstLine !== undefined && secondLine !== undefined &&
      firstLine.trim().length >= 1 && firstLine.length <= 60 &&
      secondLine.trim().length >= 1 && secondLine.length <= 60, file, `${label}.lines`);
    const when = parseNpcCondition(
      entry.when, file, `${label}.when`, calms, party, storyVariable,
    );
    return {
      id,
      area: areaId,
      speakers: [first, second],
      lines: [firstLine, secondLine],
      ...(when === undefined ? {} : { when }),
    };
  });

  const parseTurns = (
    rawTurns: unknown,
    label: string,
    allowedSpeaker: (speaker: string) => boolean,
  ): NpcDialogueTurn[] => {
    field(Array.isArray(rawTurns) && rawTurns.length >= 1 && rawTurns.length <= 2,
      file, `${label}.turns`);
    return rawTurns.map((rawTurn, turnIndex): NpcDialogueTurn => {
      const turnLabel = `${label}.turns[${turnIndex}]`;
      field(record(rawTurn), file, turnLabel);
      const speaker = rawTurn.speaker;
      field(typeof speaker === "string" && allowedSpeaker(speaker),
        file, `${turnLabel}.speaker (${String(speaker)})`);
      const text = rawTurn.text;
      field(typeof text === "string" && text.trim().length >= 1 && text.length <= 48,
        file, `${turnLabel}.text`);
      return { speaker, text };
    });
  };

  const rawPartyBanter = raw.partyBanter ?? [];
  field(Array.isArray(rawPartyBanter), file, "partyBanter");
  const seenPartyBanter = new Set<string>();
  const partyBanter: NpcPartyBanter[] = rawPartyBanter.map((entry, index): NpcPartyBanter => {
    const label = `partyBanter[${index}]`;
    field(record(entry), file, label);
    const id = entry.id;
    field(typeof id === "string" && id.trim().length > 0 && !seenPartyBanter.has(id),
      file, `${label}.id`);
    seenPartyBanter.add(id);
    const areaId = entry.area;
    field(typeof areaId === "string" && areas[areaId] !== undefined, file, `${label}.area`);
    const turns = parseTurns(entry.turns, label, (speaker) => party[speaker] !== undefined);
    const tone = entry.tone;
    field(tone === undefined || isNpcChatterTone(tone), file, `${label}.tone`);
    const when = parseNpcCondition(
      entry.when, file, `${label}.when`, calms, party, storyVariable,
    );
    return {
      id,
      area: areaId,
      turns,
      ...(tone === undefined ? {} : { tone }),
      ...(when === undefined ? {} : { when }),
    };
  });

  const rawToolEvents = raw.toolEvents ?? [];
  field(Array.isArray(rawToolEvents), file, "toolEvents");
  const seenToolEvents = new Set<string>();
  const toolEvents: NpcToolEvent[] = rawToolEvents.map((entry, index): NpcToolEvent => {
    const label = `toolEvents[${index}]`;
    field(record(entry), file, label);
    const id = entry.id;
    field(typeof id === "string" && id.trim().length > 0 && !seenToolEvents.has(id),
      file, `${label}.id`);
    seenToolEvents.add(id);
    const areaId = entry.area;
    field(typeof areaId === "string" && areas[areaId] !== undefined, file, `${label}.area`);
    const area = areas[areaId];
    const trigger = entry.trigger;
    field(isNpcToolTrigger(trigger), file, `${label}.trigger`);
    const radius = entry.radius;
    field(typeof radius === "number" && Number.isFinite(radius) && radius > 0,
      file, `${label}.radius`);
    const tone = entry.tone;
    field(isNpcToolEventTone(tone), file, `${label}.tone`);
    const turns = parseTurns(
      entry.turns,
      label,
      (speaker) =>
        area.npcs.some((npc) => npc.id === speaker) || party[speaker] !== undefined,
    );
    const hasAreaNpcs = area.npcs.some(
      (npc) => npc.id !== "bus-stop" && !npc.id.startsWith("sanctuary-"),
    );
    field(
      !hasAreaNpcs || turns.some((turn) => area.npcs.some((npc) => npc.id === turn.speaker)),
      file,
      `${label}.turns (needs an area NPC speaker)`,
    );
    const when = parseNpcCondition(
      entry.when, file, `${label}.when`, calms, party, storyVariable,
    );
    return {
      id,
      area: areaId,
      trigger,
      radius,
      tone,
      turns,
      ...(when === undefined ? {} : { when }),
    };
  });

  return { profiles, banter, partyBanter, toolEvents };
}
