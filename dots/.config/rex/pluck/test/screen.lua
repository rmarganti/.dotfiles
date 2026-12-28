-- Run with: rex do dots/.config/rex/pluck/test/screen.lua
package.path = (os.getenv("REX_PLUCK_DIR") or "dots/.config/rex/pluck") .. "/?.lua;" .. package.path
local screen = require("screen")
local CLEAR = "\27[0m\27]8;;\27\\\27[?7l\27[H\27[2J"
local R1, R2, R3 = "\27[1;1H", "\27[2;1H", "\27[3;1H"

local function same(name, got, want)
  if type(got) == "table" then got, want = table.concat(got, "|"), table.concat(want, "|") end
  if got ~= want then error(("%s:\n got %q\nwant %q"):format(name, got, want), 0) end
end

same("keeps the last rows", screen.repaint("a\r\nb\r\nc", 2), CLEAR .. R1 .. "b" .. R2 .. "c")
same("keeps blank rows", screen.repaint("a\r\nb\r\n\r\n", 3), CLEAR .. R1 .. "b" .. R2 .. R3)
same("carries style and link into the first row",
  screen.repaint("\27[1mx\27[0m\27[38;5;2m\27]8;;http://a\27\\y\r\nz", 1),
  CLEAR .. "\27[0m\27[38;5;2m\27]8;;http://a\27\\" .. R1 .. "z")
same("drops a closed link", screen.repaint("\27]8;;http://a\27\\y\27]8;;\27\\\r\nz", 1), CLEAR .. R1 .. "z")
same("joins wraps", screen.logical_lines("top\nabc\ndef\ng\nend", "top\nabcdefg\nend", 4), { "abcdefg", "end" })
same("cuts a line that starts above the screen", screen.logical_lines("abc\ndef\ng\nend", "abcdefg\nend", 3), { "defg", "end" })
same("handles different starts", screen.logical_lines("ef\ng\n\nend", "zz\nxxefg\n\nend", 2), { "", "end" })
same("falls back to rows", screen.logical_lines("a\nb", "nope", 2), { "a", "b" })
return "ok"
