using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

namespace AgentWrapper
{
    class Program
    {
        static void Main(string[] args)
        {
            try
            {
                string tempDir = Path.GetTempPath();
                string exePath = Path.Combine(tempDir, "AgentCore.exe");

                // Overwrite the existing AgentCore.exe to ensure we always run the latest version
                using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("AgentCore.exe"))
                {
                    if (stream != null)
                    {
                        using (FileStream fileStream = new FileStream(exePath, FileMode.Create))
                        {
                            stream.CopyTo(fileStream);
                        }
                    }
                }

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = exePath;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                
                Process p = new Process();
                p.StartInfo = psi;
                p.Start();
            }
            catch (Exception)
            {
            }
        }
    }
}
