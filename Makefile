public/game.mjs: demo/game/main.cpp
	em++ $< -o $@ -O2 --use-port=sdl2 -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web -sFORCE_FILESYSTEM -sEXPORTED_RUNTIME_METHODS=FS -sEXPORTED_FUNCTIONS=_boot,_move_player,_draw,_stop_game
