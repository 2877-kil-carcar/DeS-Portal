// もふもふ冒険 2：star の盤 { 謎の番号: [段の盤…] }。node tools/adv2/run.mjs make star が書く（手で直さない）
export default {
  55: [
    {"w":5,"h":4,"tall":[3],"of":"bddccbddddbdeaabeeaa","sol":[[13,1],[5,1],[4,1],[2,1],[16,1]]},
    {"w":5,"h":5,"tall":[6,17,21,22,24],"of":"eeeccccccccdddcbbaddbbadd","sol":[[22,1],[15,1],[8,1],[19,1],[1,1]]},
    {"w":6,"h":5,"tall":[5,8,13,15,24],"of":"deeeeedecceedddccebbdacabbbaaa","sol":[[23,1],[25,1],[8,1],[12,1],[4,1],[14,1]],"give":[[12,1],[14,1]]},
    {"w":6,"h":5,"tall":[5,9,16,20],"of":"aadddcaadcdcaaccccacccbbacccbb","sol":[[7,1],[22,1],[11,1],[3,1],[26,1],[18,1],[24,1]],"give":[[11,1],[26,1],[7,1],[18,1]]},
  ],
  56: [
    {"w":5,"h":5,"tall":[0,16,17,24],"of":"eeebbedbbcdddbcaddccaddcc","sol":[[15,1],[8,1],[19,1],[22,1],[1,1]],"marks":[0,24],"sky":{"t":1,"x":0,"y":0}},
    {"w":5,"h":5,"tall":[3,10,15,21],"of":"eebbdeebbdeaaddfffddffccd","sol":[[11,1],[8,1],[22,1],[19,1],[0,1],[20,1]],"sky":{"t":2,"x":0,"y":0}},
    {"w":5,"h":5,"tall":[8,17,21],"of":"dddccdccccdbbacbbeaceeeec","sol":[[18,1],[11,1],[9,1],[2,1],[20,1]],"part":1,"marks":1,"pole":24,"sky":{"t":3,"x":3,"y":1}},
    {"w":5,"h":5,"tall":[6,17,21],"of":"bbbccbbbccbffadefaadeaaad","sol":[[22,1],[1,1],[8,1],[19,1],[20,1],[11,1]],"part":1,"marks":1,"pole":16,"sky":{"t":0,"x":0,"y":2},"give":[[8,1],[11,1]]},
  ],
  57: [
    {"w":5,"h":5,"tall":[],"of":"eeeaacccaabbcbabbbbabbdda","sol":[[19,1],[15,1],[12,1],[22,1],[1,1]],"dark":[17]},
    {"w":5,"h":5,"tall":[],"of":"bbcccbbcccaaaacaaaacaaacc","sol":[[22,1],[0,1],[14,1],[7,1],[11,1]],"dark":[12]},
    {"w":6,"h":6,"tall":[],"of":"ffffccfffffceffbacggfbaaggggggggggdd","sol":[[23,1],[21,1],[4,1],[34,1],[12,1],[8,1],[25,1]],"part":1,"mine":35,"at":22},
    {"w":6,"h":6,"tall":[4,10,12,16,17,21,26,28,34],"of":"ffffacffffccdddfccddeeccddeebcdddebc","sol":[[4,1],[34,1],[17,1],[12,1],[21,1],[8,1]],"part":1,"mine":35,"at":16},
  ],
  58: [
    {"w":6,"h":5,"tall":[],"a":"...bbbaa.bbbdd.bbbdddbccddddcc","b":"abbbbcaabbdcaaabdceeeddceeeddd","sol":[[6,1],[2,1],[17,1],[28,1],[19,1]]},
    {"w":6,"h":6,"tall":[],"a":"ffcaaaffccaaffcccceebbddeebdddeddddd","b":"cccbbacccbbafffbbafffbdaeeebddeeeddd","veil":[12,8],"sol":[[5,1],[21,1],[34,1],[25,1]]},
    {"w":6,"h":6,"tall":[],"a":"efffffefffffeaabccaabbbbaabbdbaaaadd","b":"bbgcccbbgeccbaaeccbdaaccbddaaabbdaff","anti":1,"sol":[[31,1],[20,1],[17,1],[28,1],[6,1],[3,1]]},
  ],
  59: [
    {"w":5,"h":5,"tall":[],"two":1,"a":"aaaaaaafbdccfbdecffdecfff","b":"aabbbbbbbbbbbbbbbcbbcccbb","sol":[[0,1],[1,3],[8,1],[10,3],[11,1],[19,1],[20,1],[21,3],[22,1]]},
    {"w":5,"h":4,"tall":[],"two":1,"a":"bbaacbbbacedddcedddd","b":"aaaebdccebdddeeddddd","sol":[[2,1],[5,1],[9,1],[12,1],[15,1],[0,3],[4,3],[7,3],[10,3],[14,3]]},
    {"w":5,"h":5,"tall":[],"two":1,"free":1,"a":"..bb.a.bc...eee..eed..ddd","b":"aa..b.c..bdc...dd...dd...","give":[[23,1]],"sol":[[0,1],[2,3],[5,3],[8,1],[9,3],[11,1],[18,3],[21,3],[23,1]]},
  ],
};
