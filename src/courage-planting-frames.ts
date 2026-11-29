// Atlas rectangle, map origin and ground contact in the 1536 × 1024 painting.
// Curved rows have additional [x, ground y] samples.
export type AtlasEntry = readonly [name: string, sx: number, sy: number, w: number, h: number, x: number, y: number, feet: number, profile?: readonly (readonly [number, number])[]];
export const couragePropFrames: readonly AtlasEntry[] = [
  ["ancient-tree", 2, 2, 728, 499, 195, 151, 553],
  ["apple-tree", 733, 2, 220, 173, 1268, 283, 451],
  ["bench", 956, 2, 107, 67, 1226, 709, 773],
  ["bridge-back", 2, 504, 181, 29, 886, 527, 552],
  ["bridge-front", 186, 504, 186, 41, 883, 579, 615],
  ["theatre", 375, 504, 130, 103, 750, 79, 178],
  ["bird-perch", 508, 504, 73, 92, 178, 130, 219],
  ["stump", 584, 504, 42, 29, 131, 198, 224],
  ["sluice", 629, 504, 74, 104, 979, 297, 354],
  ["rolling-track", 706, 504, 197, 96, 1256, 500, 587, [[1256, 571], [1289, 573], [1364, 582], [1422, 591], [1453, 592]]],
  ["nw-tree", 2, 707, 354, 218, 0, 0, 211],
  ["north-tree", 359, 707, 164, 117, 619, 0, 115],
  ["fruit-0", 2, 1453, 226, 127, 1269, 282, 451],
  ["fruit-1", 231, 1453, 226, 127, 1269, 282, 451],
  ["fruit-2", 460, 1453, 226, 127, 1269, 282, 451],
  ["courage-flower", 689, 1453, 64, 51, 1172, 92, 145],
];

export const courageBloomFrames = {
  "prism-lily": ["prism-lily", 756, 1453, 69, 55, 1071, 521, 574],
  "prism-peony": ["prism-peony", 828, 1453, 73, 57, 1218, 392, 446],
} as const satisfies Record<string, AtlasEntry>;

// The ground painting includes the meadow flowers and border plantings. Only plants
// with a raised crown or tall stems and the wooden fences need a second depth pass.
export const couragePlantingFrames: readonly AtlasEntry[] = [
  ["bench-edge-pink", 2, 1583, 104, 79, 1432, 699, 777],
  ["bench-left-pink", 633, 1281, 125, 82, 1345, 657, 738],
  ["bench-right-pink", 291, 930, 122, 53, 1414, 633, 685],
  ["east-apple-daisy", 125, 1583, 104, 76, 1432, 424, 498],
  ["flower-yard-back", 273, 1765, 238, 72, 1085, 60, 82, [[1087, 129], [1093, 112], [1106, 100], [1135, 85], [1171, 78], [1206, 75], [1244, 77], [1282, 87], [1307, 104], [1319, 128]]],
  ["flower-yard-front-left", 323, 1680, 107, 81, 1085, 120, 184, [[1087, 129], [1092, 151], [1105, 168], [1133, 183], [1160, 191], [1188, 198]]],
  ["flower-yard-front-right", 528, 1583, 94, 86, 1231, 115, 184, [[1231, 198], [1259, 192], [1285, 181], [1305, 166], [1316, 150], [1321, 127]]],
  ["hollyhock", 2, 930, 147, 229, 65, 587, 805, [[58, 729], [94, 748], [130, 773], [164, 793], [190, 806], [227, 809]]],
  ["north-flower-tree", 773, 1281, 113, 102, 996, 44, 143],
  ["north-west-pink", 904, 1281, 151, 76, 359, 8, 81],
  ["nurse-east-white", 2, 1680, 76, 77, 1460, 189, 263],
  ["nurse-fence-back", 782, 1680, 201, 78, 1317, 61, 89, [[1320, 126], [1331, 105], [1354, 90], [1380, 80], [1411, 78], [1446, 86], [1480, 99], [1503, 116], [1514, 136]]],
  ["nurse-fence-side", 2, 1765, 38, 76, 1484, 134, 194, [[1487, 210], [1504, 193], [1514, 170], [1518, 146]]],
  ["sluice-iris", 853, 1765, 125, 69, 978, 383, 446, [[975, 431], [1002, 439], [1036, 448], [1061, 440], [1089, 426], [1107, 416]]],
  ["south-weave-east", 2, 1162, 735, 116, 799, 866, 964, [[802, 972], [865, 979], [960, 982], [1058, 974], [1165, 965], [1274, 953], [1384, 937], [1479, 912], [1535, 893]]],
  ["south-weave-west", 2, 1281, 628, 110, 13, 872, 969, [[0, 893], [46, 906], [93, 923], [156, 943], [221, 954], [290, 966], [379, 976], [476, 979], [549, 975], [637, 969]]],
  ["spring-iris", 237, 1583, 161, 88, 1010, 231, 319, [[1008, 298], [1038, 306], [1066, 319], [1103, 306], [1151, 283], [1173, 280]]],
  ["top-east-pink", 401, 1583, 100, 79, 1299, 30, 106],
];
