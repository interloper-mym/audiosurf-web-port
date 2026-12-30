// Writes the instructions of one function. Arguments: output file, entry address.
import ghidra.app.script.GhidraScript;
import ghidra.program.model.listing.*;
import java.io.*;
public class DumpAsm extends GhidraScript {
  public void run() throws Exception {
    String[] a = getScriptArgs();
    Function f = getFunctionAt(toAddr(a[1]));
    try (PrintWriter w = new PrintWriter(new FileWriter(a[0]))) {
      for (Instruction i : currentProgram.getListing().getInstructions(f.getBody(), true)) w.println(i.getAddress() + "  " + i);
    }
  }
}
