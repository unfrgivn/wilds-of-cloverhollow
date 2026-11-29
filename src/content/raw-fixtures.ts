import fixtureData from "../../content/fixtures/new-game.json";
import harnessFixtureData from "../../content/fixtures/harness.json";
import plazaFixtureData from "../../content/fixtures/plaza.json";
import plazaPartyFixtureData from "../../content/fixtures/plaza-party.json";
import parkFixtureData from "../../content/fixtures/park.json";
import playgroundFixtureData from "../../content/fixtures/playground.json";
import schoolFixtureData from "../../content/fixtures/school.json";
import bayFixtureData from "../../content/fixtures/bay.json";
import passFixtureData from "../../content/fixtures/pass.json";
import trailFixtureData from "../../content/fixtures/trail.json";
import hillsFixtureData from "../../content/fixtures/hills.json";
import passPartyFixtureData from "../../content/fixtures/pass-party.json";
import woodsFixtureData from "../../content/fixtures/woods.json";
import parkEastFixtureData from "../../content/fixtures/park-east.json";
import hillsNorthFixtureData from "../../content/fixtures/hills-north.json";
import hillsCalmFixtureData from "../../content/fixtures/hills-calm.json";
import hillsLookoutQaFixtureData from "../../content/fixtures/hills-lookout-qa.json";
import kitchenFixtureData from "../../content/fixtures/kitchen.json";
import classroomFixtureData from "../../content/fixtures/classroom.json";
import gymFixtureData from "../../content/fixtures/gym.json";
import eastHallFixtureData from "../../content/fixtures/east-hall.json";
import clubhouseFixtureData from "../../content/fixtures/clubhouse.json";
import lodgeFixtureData from "../../content/fixtures/lodge.json";
import musicFixtureData from "../../content/fixtures/music.json";
import arcadeFixtureData from "../../content/fixtures/arcade.json";
import cavernFixtureData from "../../content/fixtures/cavern.json";
import cafeFixtureData from "../../content/fixtures/cafe.json";
import marketFixtureData from "../../content/fixtures/market.json";
import parlorFixtureData from "../../content/fixtures/parlor.json";
import sanctuaryFixtureData from "../../content/fixtures/sanctuary.json";
import sueCottageFixtureData from "../../content/fixtures/sue-cottage.json";
import jordanCabinFixtureData from "../../content/fixtures/jordan-cabin.json";
import miloHouseFixtureData from "../../content/fixtures/milo-house.json";
import rosieCottageFixtureData from "../../content/fixtures/rosie-cottage.json";
import summitFixtureData from "../../content/fixtures/summit.json";
import islandFixtureData from "../../content/fixtures/island.json";
import festivalFixtureData from "../../content/fixtures/festival.json";
import mistFixtureData from "../../content/fixtures/mist.json";
import bayDuoFixtureData from "../../content/fixtures/bay-duo.json";
import woodsDuoFixtureData from "../../content/fixtures/woods-duo.json";
import arcadeEncoreFixtureData from "../../content/fixtures/arcade-encore.json";

/** Declarative static JSON table for all 41 world spawn/QA fixtures. */
export const RAW_FIXTURES: readonly [string, unknown][] = [
  ["new-game", fixtureData], ["harness", harnessFixtureData], ["plaza", plazaFixtureData],
  ["plaza-party", plazaPartyFixtureData], ["park", parkFixtureData],
  ["playground", playgroundFixtureData], ["school", schoolFixtureData], ["bay", bayFixtureData],
  ["pass", passFixtureData], ["pass-party", passPartyFixtureData], ["trail", trailFixtureData],
  ["hills", hillsFixtureData], ["woods", woodsFixtureData], ["park-east", parkEastFixtureData],
  ["hills-north", hillsNorthFixtureData], ["hills-calm", hillsCalmFixtureData],
  ["hills-lookout-qa", hillsLookoutQaFixtureData], ["kitchen", kitchenFixtureData],
  ["classroom", classroomFixtureData], ["gym", gymFixtureData], ["east-hall", eastHallFixtureData],
  ["clubhouse", clubhouseFixtureData], ["lodge", lodgeFixtureData], ["music", musicFixtureData],
  ["arcade", arcadeFixtureData], ["cavern", cavernFixtureData], ["cafe", cafeFixtureData],
  ["market", marketFixtureData], ["parlor", parlorFixtureData], ["sanctuary", sanctuaryFixtureData],
  ["sue-cottage", sueCottageFixtureData], ["jordan-cabin", jordanCabinFixtureData],
  ["milo-house", miloHouseFixtureData], ["rosie-cottage", rosieCottageFixtureData],
  ["summit", summitFixtureData], ["island", islandFixtureData], ["festival", festivalFixtureData],
  ["mist", mistFixtureData], ["bay-duo", bayDuoFixtureData], ["woods-duo", woodsDuoFixtureData],
  ["arcade-encore", arcadeEncoreFixtureData],
];
