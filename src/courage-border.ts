import { courageOutline } from "./courage-layout.ts";

// The round gate stakes stand directly beside the open strip of paving. Only
// their actual silhouettes should occlude the player as she approaches them.
export const courageBorder = [
  {id:"south-gate-west-post", y:919, points:courageOutline([
    [637,907],[640,901],[647,898],[655,900],[659,904],[660,910],
    [659,969],[656,977],[648,980],[638,978],[635,973],
  ])},
  {id:"south-gate-east-post", y:919, points:courageOutline([
    [781,907],[784,901],[791,898],[798,900],[802,904],[803,909],
    [802,973],[798,977],[789,980],[781,978],[779,973],
  ])},
];
