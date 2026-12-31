/* 読み込んだ JSON データと、依存の向きを一方通行に保つための呼び出し口 */
export const DATA = {};
/* 先に読み込まれるモジュールが、後のモジュールの関数を呼ぶときに使う（循環 import を避ける） */
export const hooks = {};
