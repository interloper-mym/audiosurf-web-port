# Converts the game's tutorial videos (WMV) to MP4 copies for the browser, with the converter built into Windows.
param([string]$From,[string]$To)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
[void][Windows.Media.Transcoding.MediaTranscoder,Windows.Media,ContentType=WindowsRuntime]
[void][Windows.Media.MediaProperties.MediaEncodingProfile,Windows.Media,ContentType=WindowsRuntime]
$ext=[System.WindowsRuntimeSystemExtensions].GetMethods()
$op=$ext|?{$_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'}|select -First 1
$act=$ext|?{$_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1'}|select -First 1
function Wait-Result($o,$t){$k=$op.MakeGenericMethod($t).Invoke($null,@($o));$k.Wait();$k.Result}
$dir=Wait-Result ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($To)) ([Windows.Storage.StorageFolder])
foreach($f in Get-ChildItem $From -Filter *.wmv){
  $src=Wait-Result ([Windows.Storage.StorageFile]::GetFileFromPathAsync($f.FullName)) ([Windows.Storage.StorageFile])
  $dst=Wait-Result ($dir.CreateFileAsync($f.BaseName+'.mp4',[Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $in=Wait-Result ([Windows.Media.MediaProperties.MediaEncodingProfile]::CreateFromFileAsync($src)) ([Windows.Media.MediaProperties.MediaEncodingProfile])
  $p=[Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp4([Windows.Media.MediaProperties.VideoEncodingQuality]::Vga)
  $p.Video.Width=$in.Video.Width;$p.Video.Height=$in.Video.Height;$p.Video.Bitrate=2500000
  $r=Wait-Result ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($src,$dst,$p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if($r.CanTranscode){$act.MakeGenericMethod([double]).Invoke($null,@($r.TranscodeAsync())).Wait();"$($f.Name) $($in.Video.Width)x$($in.Video.Height) $($in.Video.Subtype) done"}else{"$($f.Name) failed: $($r.FailureReason)"}}
