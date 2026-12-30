#include <SDL.h>
#include <algorithm>
#include <cmath>
#include <cstdio>

static SDL_Window *window;
static SDL_Renderer *renderer;
static int x, y, mask, moves;
static constexpr int gems[][2] = {{0, 1}, {4, 0}, {5, 4}, {1, 5}};
static constexpr int rocks[][2] = {{1, 1}, {3, 1}, {4, 3}, {2, 4}, {0, 4}};
static bool blocked(int i, int j) {
  for (auto &r : rocks)
    if (i == r[0] && j == r[1])
      return true;
  return false;
}

extern "C" int boot(int state) {
  FILE *f = fopen("/selection.json", "rb");
  if (!f)
    return 1;
  fclose(f);
  if (SDL_Init(SDL_INIT_VIDEO))
    return 2;
  window = SDL_CreateWindow("Signal Run", 0, 0, 400, 236, 0);
  if (!window)
    return 3;
  renderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE);
  if (!renderer)
    return 4;
  x = state & 7;
  y = (state >> 3) & 7;
  mask = (state >> 6) & 15;
  moves = state >> 10;
  return 0;
}
extern "C" void stop_game() {
  SDL_DestroyRenderer(renderer);
  SDL_DestroyWindow(window);
  SDL_Quit();
}
extern "C" int move_player(int dx, int dy) {
  int i = x + dx, j = y + dy;
  if (mask != 15 && i >= 0 && j >= 0 && i < 6 && j < 6 && !blocked(i, j)) {
    x = i;
    y = j;
    moves = std::min(moves + 1, 1000000);
    for (int g = 0; g < 4; ++g)
      if (x == gems[g][0] && y == gems[g][1])
        mask |= 1 << g;
    FILE *f = fopen("/run.dat", "wb");
    if (f) {
      fwrite(&moves, sizeof(moves), 1, f);
      fclose(f);
    }
  }
  return x | (y << 3) | (mask << 6) | (moves << 10);
}

static void rect(int x, int y, int w, int h, unsigned c) {
  SDL_SetRenderDrawColor(renderer, c >> 16, c >> 8, c, 255);
  SDL_Rect r = {x, y, w, h};
  SDL_RenderFillRect(renderer, &r);
}
static void tile(int x, int y, int w, int c) {
  for (int k = -w / 2; k <= w / 2; ++k) {
    int a = w - 2 * std::abs(k);
    rect(x - a, y + k, a * 2 + 1, 1, c);
  }
}
extern "C" void draw(int t) {
  SDL_PumpEvents();
  SDL_FlushEvents(SDL_FIRSTEVENT, SDL_LASTEVENT);
  rect(0, 0, 400, 236, 0x101d23);
  for (int i = 0; i < 90; i++)
    rect((i * 97) % 400, (i * i * 7) % 236, 2, 1, 0x35564e);
  for (int i = 0; i < 6; i++)
    for (int j = 0; j < 6; j++) {
      int a = 200 + 30 * (i - j), b = 42 + 15 * (i + j);
      for (int h = 13; h > 0; --h)
        tile(a, b + h, 30, h > 9 ? 0x1b3833 : 0x32604e);
      tile(a, b, 30, 0x17322e);
      tile(a, b, 28, (i + j) % 2 ? 0x63a367 : 0x76b76c);
      rect(a - 11, b, 3, 2, 0x49875c);
      rect(a - 7, b - 2, 2, 4, 0x49875c);
      if (blocked(i, j)) {
        tile(a, b, 18, 0x345546);
        rect(a - 11, b - 19, 23, 19, 0x405967);
        tile(a, b - 18, 12, 0x9daea0);
        rect(a + 1, b - 12, 11, 12, 0x253f4b);
      }
      for (int g = 0; g < 4; ++g)
        if (!(mask & (1 << g)) && gems[g][0] == i && gems[g][1] == j) {
          tile(a, b, 10, 0x417454);
          int top = b - 15 + int(2 * std::sin(t * .004 + g));
          for (int k = -9; k <= 9; k++) {
            int w = 6 - std::abs(k) * 2 / 3;
            rect(a - w, top + k, w + 1, 1, 0xfff7a3);
            rect(a, top + k, w + 1, 1, 0xffac39);
          }
          rect(a + 9, top - 8, 5, 1, 0xffffff);
          rect(a + 11, top - 10, 1, 5, 0xffffff);
        }
      if (i == x && j == y) {
        tile(a, b, 26, 0xcbff75);
        tile(a, b, 17, 0x36523f);
        for (int s : {-9, 3})
          rect(a + s, b - 8, 6, 9, 0x152729);
        rect(a - 9, b - 17, 18, 13, 0xf2f6da);
        rect(a - 13, b - 30, 26, 19, 0x13292c);
        rect(a - 11, b - 30, 22, 16, 0xe5f7d9);
        rect(a - 8, b - 26, 18, 9, 0x163433);
        for (int s : {-5, 4})
          rect(a + s, b - 24, 3, 5, 0xbcff68);
        rect(a - 1, b - 36, 2, 6, 0x183c34);
        rect(a - 3, b - 38, 6, 5, 0xc3ff68);
      }
    }
  SDL_RenderPresent(renderer);
}
