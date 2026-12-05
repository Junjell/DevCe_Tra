iOS setup notes

On a Mac with Xcode:
1. Open ios/Runner.xcworkspace.
2. In Signing & Capabilities, add Background Modes > Location updates.
3. Add meaningful location usage descriptions to ios/Runner/Info.plist, such as:
   NSLocationWhenInUseUsageDescription
   NSLocationAlwaysAndWhenInUseUsageDescription
4. Configure the appropriate Always authorization flow and explain it to the user.
5. Test on a physical iPhone.

iOS may suspend apps and defer location delivery. Background location does not guarantee uninterrupted, fixed-interval updates. App Store review requires a legitimate, clearly disclosed background-location purpose.
