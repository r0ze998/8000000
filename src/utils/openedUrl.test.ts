import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { listenLogin } from './cloud';
import { listenWidget } from './widget';

jest.mock('@capacitor/app', () => ({ App: { addListener: jest.fn(), getLaunchUrl: jest.fn() } }));

type Handler = (event: { url: string }) => void;

test('閉じているときにウィジェットを押しても、先に待つログインに取られず届く', async () => {
  // 端末と同じく、起動したときのアドレスは最初に待った1つにだけ、あとから渡す
  let kept: string | null = 'yaoyorozu://pray';
  const listeners: Handler[] = [];
  jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
  (App.getLaunchUrl as jest.Mock).mockResolvedValue({ url: kept });
  (App.addListener as jest.Mock).mockImplementation(async (_name: string, handler: Handler) => {
    const url = kept;
    kept = null;
    listeners.push(handler);
    await Promise.resolve();
    if (url) handler({ url });
    return { remove: jest.fn() };
  });

  const onFail = jest.fn();
  const onPray = jest.fn();
  const stopLogin = listenLogin(onFail);
  const stopWidget = listenWidget(onPray);
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
  expect(onPray).toHaveBeenCalledTimes(1);
  expect(onFail).not.toHaveBeenCalled();

  // 開いている間も届き、待つのをやめたら届かない
  listeners.forEach(handle => handle({ url: 'yaoyorozu://pray' }));
  expect(onPray).toHaveBeenCalledTimes(2);
  stopWidget();
  stopLogin();
  listeners.forEach(handle => handle({ url: 'yaoyorozu://pray' }));
  expect(onPray).toHaveBeenCalledTimes(2);
});
