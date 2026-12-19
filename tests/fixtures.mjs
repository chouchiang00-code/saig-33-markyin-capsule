// Fictional writing exercises. This folder is never served to a browser.
export const rounds = [
  {
    id: 'A', answers: ['我还没决定留不留武汉。', '想继续每周画两次画。', '请原样保留“别把它变成任务”。'],
    expected: '我还没决定留不留武汉。\n我想继续每周画两次画。\n别把它变成任务', art: 'river'
  },
  {
    id: 'B', answers: ['昨天我陪姐姐走了五公里。', '说错了，是三公里。十年后想再一起走一次。', '留下这句“走慢点也没关系”。'],
    expected: '昨天我陪姐姐走了三公里。\n十年后想再一起走一次。\n走慢点也没关系', art: 'stars'
  },
  {
    id: 'C', answers: ['今天我在窗边种了一盆薄荷。', '这题我想跳过。', '只写“你还记得薄荷的香味吗？”不要署名。'],
    expected: '你还记得薄荷的香味吗？', art: 'window'
  }
];

