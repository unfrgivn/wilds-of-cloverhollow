// What the iOS app listens for (ios/App/App/GameViewController.swift, FlightRecorder.swift).
type NativeSink = { postMessage: (note: string) => unknown };
interface Window {
  webkit?: { messageHandlers?: { flightRecorder?: NativeSink; thermalState?: NativeSink } };
}
