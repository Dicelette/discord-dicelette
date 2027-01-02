import { calc } from "./calc";
import { displayUser } from "./display";
import { editAvatar } from "./edit";
import { graph } from "./graph";

export { math } from "./math";

export const GIMMICK = [displayUser, graph, editAvatar, calc];
export * from "./8ball";
export * from "./calc";
export * from "./choose";
export * from "./display";
export * from "./edit";
export * from "./graph";
export { chart, convertHexToRGBA, generateColor, imagePersonalized } from "./graph/draw";
export { getMax, getMin } from "./graph/utils";
export * from "./headtail";
export { commandHelp, createHelpMessageDB, GetInfo, help, helpAtInvit } from "./help";
export * from "./info";
export { default as getCount } from "./karma";
export * from "./math";
export { default as newScene } from "./new_scene";
