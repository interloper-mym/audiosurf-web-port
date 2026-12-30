// Writes raw instructions for an address range, including code Ghidra left undefined. Arguments: output, start, end.
import ghidra.app.script.GhidraScript;
import ghidra.program.model.listing.*;
import ghidra.program.model.address.*;
import java.io.*;
public class DumpRange extends GhidraScript {
  public void run() throws Exception {
    String[] a = getScriptArgs(); Address s = toAddr(a[1]), e = toAddr(a[2]);
    for (Address p = s; p.compareTo(e) < 0; p = p.add(16)) if (getInstructionContaining(p) == null) disassemble(p);
    try (PrintWriter w = new PrintWriter(new FileWriter(a[0]))) {
      for (Instruction i : currentProgram.getListing().getInstructions(new AddressSet(s, e), true)) w.println(i.getAddress() + "  " + i);
    }
  }
}
